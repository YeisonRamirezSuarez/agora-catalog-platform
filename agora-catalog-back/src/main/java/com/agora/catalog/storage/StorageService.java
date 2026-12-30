package com.agora.catalog.storage;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.DirectoryIteratorException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Fotos en el disco del servidor ({@code STORAGE_PATH}), servidas en {@code /api/uploads/**}.
 *
 * <p>Cada archivo lleva un nombre aleatorio y nunca se sobrescribe: cambiar una foto crea un archivo
 * nuevo y borra el anterior, así el navegador puede guardarlas en caché para siempre.
 *
 * <p>Con {@code S3_BUCKET} las fotos originales viven en ese bucket de AWS y el disco es una copia rápida que se puede
 * perder: la foto que falte se vuelve a traer. Las versiones livianas nunca van al bucket, porque se crean solas.
 */
@Slf4j
@Service
public class StorageService {

    /** Prefijo público de las URL que se guardan en la base. */
    public static final String URL_PREFIX = "/api/uploads/";

    /**
     * Versiones livianas que pide el catálogo ({@code <uuid>-400.jpg}). Medidas fijas y solo de la foto original (nunca
     * {@code <uuid>-400-400.jpg}): así nadie llena el disco pidiendo tamaños.
     */
    private static final Pattern VERSION = Pattern.compile("(.+/[0-9a-f-]{36})-(200|400|1200|2000)\\.jpg");

    /** Lo único que se le pide al bucket: la foto original de una empresa ({@code 1/productos/<uuid>.jpg}). */
    private static final Pattern ORIGINAL = Pattern.compile("\\d+/[a-z]+/[0-9a-f-]{36}\\.jpg");

    private final Path root;
    private final String bucket;
    /** null sin {@code S3_BUCKET}: las fotos viven solo en el disco. */
    private final S3Client s3;
    private final ImagenService imagenes;

    /** La región y el permiso del bucket salen del servidor (el rol de la máquina en AWS): no se configuran llaves. */
    @Autowired
    public StorageService(@Value("${settings.storage-path:./uploads}") String storagePath,
                          @Value("${settings.s3-bucket:}") String bucket, ImagenService imagenes) {
        this(storagePath, bucket, bucket.isBlank() ? null : S3Client.create(), imagenes);
    }

    StorageService(String storagePath, String bucket, S3Client s3, ImagenService imagenes) {
        this.root = Path.of(storagePath).toAbsolutePath().normalize();
        this.bucket = bucket;
        this.s3 = s3;
        this.imagenes = imagenes;
    }

    public Path root() {
        return root;
    }

    /** Guarda un JPG de la empresa y devuelve su URL pública. */
    public String guardar(long empresaId, String carpeta, byte[] jpg) {
        String relativo = empresaId + "/" + carpeta + "/" + UUID.randomUUID() + ".jpg";
        Path destino = root.resolve(relativo);
        try {
            if (s3 != null) s3.putObject(b -> b.bucket(bucket).key(relativo).contentType("image/jpeg"), RequestBody.fromBytes(jpg));
            Files.createDirectories(destino.getParent());
            Files.write(destino, jpg);
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo guardar la foto", e);
        }
        return URL_PREFIX + relativo;
    }

    /** Archivo en disco de una URL propia; null si la URL no es de esta carpeta. */
    public Path ruta(String url) {
        if (url == null || !url.startsWith(URL_PREFIX)) return null;
        Path archivo = root.resolve(url.substring(URL_PREFIX.length())).normalize();
        return archivo.startsWith(root) ? archivo : null; // nada fuera de la carpeta
    }

    /** Nombre en el bucket de una foto original propia; null sin bucket o si la URL no tiene esa forma. */
    private String clave(String url) {
        if (s3 == null || url == null || !url.startsWith(URL_PREFIX)) return null;
        String relativo = url.substring(URL_PREFIX.length());
        return ORIGINAL.matcher(relativo).matches() ? relativo : null;
    }

    /** La foto original en disco; si solo está en el bucket, se trae. null si la foto no es nuestra o no está. */
    public Path original(String url) {
        Path archivo = ruta(url);
        if (archivo == null || Files.isRegularFile(archivo)) return archivo;
        String clave = clave(url);
        if (clave == null) return null;
        try {
            escribir(archivo, s3.getObjectAsBytes(b -> b.bucket(bucket).key(clave)).asByteArray());
        } catch (NoSuchKeyException e) {
            return null;
        } catch (IOException | SdkException e) {
            log.warn("[STORAGE] No se pudo traer {} de S3: {}", clave, e.getMessage());
        }
        return Files.isRegularFile(archivo) ? archivo : null;
    }

    /** Se escribe aparte y se mueve: dos visitas a la vez nunca ven un archivo a medias. */
    private static void escribir(Path destino, byte[] datos) throws IOException {
        Files.createDirectories(destino.getParent());
        Path tmp = Files.createTempFile(destino.getParent(), "foto", ".tmp");
        try {
            Files.write(tmp, datos);
            Files.move(tmp, destino, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } finally {
            Files.deleteIfExists(tmp);
        }
    }

    /** URL de una foto más liviana: {@code <uuid>-400.jpg} mide 400 px de lado mayor. */
    public static String liviana(String url, int lado) {
        return url.replaceFirst("\\.jpg$", "-" + lado + ".jpg");
    }

    /**
     * La {@link #liviana} ya creada: se crea la primera vez y queda en disco. null si la foto no es nuestra, no está o no
     * se pudo crear.
     */
    public String version(String url, int lado) {
        Path original = original(url);
        if (original == null) return null;
        String liviana = liviana(url, lado);
        Path destino = ruta(liviana);
        if (Files.isRegularFile(destino)) return liviana;
        try {
            escribir(destino, imagenes.version(Files.readAllBytes(original), lado));
        } catch (IOException | RuntimeException e) {
            log.warn("[STORAGE] No se pudo achicar {} a {} px: {}", original, lado, e.getMessage());
        }
        return Files.isRegularFile(destino) ? liviana : null;
    }

    /**
     * Archivo que sale cuando el navegador pide una foto. Una versión liviana se crea la primera vez; si no se puede
     * (disco lleno), sale la foto original: más pesada, pero se ve.
     */
    String servir(String relativo) {
        Matcher m = VERSION.matcher(relativo);
        if (!m.matches()) {
            original(URL_PREFIX + relativo); // queda en disco, de donde se sirve
            return relativo;
        }
        String original = m.group(1) + ".jpg";
        return version(URL_PREFIX + original, Integer.parseInt(m.group(2))) == null ? original : relativo;
    }

    /**
     * Borra el archivo de una URL propia y sus versiones livianas. Nunca falla: una foto huérfana no debe
     * deshacer un cambio.
     */
    public void borrar(String url) {
        Path archivo = ruta(url);
        if (archivo == null) return;
        String clave = clave(url);
        try {
            if (clave != null) s3.deleteObject(b -> b.bucket(bucket).key(clave));
        } catch (SdkException e) {
            log.warn("[STORAGE] No se pudo borrar {} de S3: {}", clave, e.getMessage());
        }
        try {
            Files.deleteIfExists(archivo);
            if (!Files.isDirectory(archivo.getParent())) return;
            String nombre = archivo.getFileName().toString().replaceFirst("\\.jpg$", "");
            try (DirectoryStream<Path> versiones = Files.newDirectoryStream(archivo.getParent(), nombre + "-*.jpg")) {
                for (Path v : versiones) Files.deleteIfExists(v);
            }
        } catch (IOException | DirectoryIteratorException e) {
            log.warn("[STORAGE] No se pudo borrar {}: {}", archivo, e.getMessage());
        }
    }
}
