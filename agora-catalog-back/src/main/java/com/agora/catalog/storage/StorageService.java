package com.agora.catalog.storage;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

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
 */
// shortcut: disco local de un solo servidor; con dos servidores o mucho tráfico, pasar a S3/R2 (ESPECIFICACION §12).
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

    private final Path root;
    private final ImagenService imagenes;

    public StorageService(@Value("${settings.storage-path:./uploads}") String storagePath, ImagenService imagenes) {
        this.root = Path.of(storagePath).toAbsolutePath().normalize();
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

    /**
     * URL de una foto más liviana ({@code <uuid>-400.jpg}: 400 px de lado mayor). Se crea la primera vez y queda en
     * disco; null si la foto no es nuestra, no está o no se pudo crear.
     */
    public String version(String url, int lado) {
        Path original = ruta(url);
        if (original == null || !Files.isRegularFile(original)) return null;
        String liviana = url.replaceFirst("\\.jpg$", "-" + lado + ".jpg");
        Path destino = ruta(liviana);
        if (Files.isRegularFile(destino)) return liviana;
        try {
            // Se escribe aparte y se mueve: dos visitas a la vez nunca ven un archivo a medias.
            Path tmp = Files.createTempFile(destino.getParent(), "version", ".tmp");
            try {
                Files.write(tmp, imagenes.version(Files.readAllBytes(original), lado));
                Files.move(tmp, destino, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } finally {
                Files.deleteIfExists(tmp);
            }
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
        if (!m.matches()) return relativo;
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
