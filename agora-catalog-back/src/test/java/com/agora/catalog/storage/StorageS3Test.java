package com.agora.catalog.storage;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.core.sync.ResponseTransformer;
import software.amazon.awssdk.http.AbortableInputStream;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectResponse;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectResponse;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Con S3_BUCKET: el bucket guarda las fotos originales y el disco es una copia que se puede perder. */
class StorageS3Test {

    @TempDir
    private Path raiz;
    private final Bucket bucket = new Bucket();
    private StorageService storage;

    @BeforeEach
    void crear() {
        storage = new StorageService(raiz.toString(), "fotos", bucket, new ImagenService());
    }

    @Test
    void guardaEnElBucketYEnElDisco() throws IOException {
        byte[] foto = jpg(1200, 900);
        String url = storage.guardar(1, "productos", foto);

        assertThat(bucket.fotos).containsOnlyKeys(clave(url));
        assertThat(bucket.fotos.get(clave(url))).isEqualTo(foto);
        assertThat(bucket.tipos).containsExactly("image/jpeg");
        assertThat(storage.ruta(url)).hasBinaryContent(foto);
    }

    @Test
    void siElBucketNoRespondeNoSeGuardaAMedias() throws IOException {
        bucket.caido = true;

        assertThatThrownBy(() -> storage.guardar(1, "productos", jpg(1200, 900))).isInstanceOf(SdkClientException.class);
        assertThat(archivos()).isEmpty();
    }

    @Test
    void laFotoQueSoloEstaEnElBucketSeTraeUnaVez() throws IOException {
        byte[] foto = jpg(1200, 900);
        String url = storage.guardar(1, "productos", foto);
        Files.delete(storage.ruta(url));

        assertThat(storage.servir(clave(url))).isEqualTo(clave(url));
        assertThat(storage.original(url)).hasBinaryContent(foto);
        assertThat(archivos()).as("sin temporales").hasSize(1);
        assertThat(bucket.pedidas).as("la segunda vez sale del disco").containsExactly(clave(url));
    }

    @Test
    void laVersionLivianaSaleDeLaFotoDelBucketYSeQuedaEnElDisco() throws IOException {
        String url = storage.guardar(1, "portada", jpg(3200, 1508));
        Files.delete(storage.ruta(url));
        String liviana = clave(url).replace(".jpg", "-1200.jpg");

        assertThat(storage.servir(liviana)).isEqualTo(liviana);
        assertThat(ImageIO.read(raiz.resolve(liviana).toFile()).getWidth()).isEqualTo(1200);
        assertThat(bucket.fotos).containsOnlyKeys(clave(url));
    }

    @Test
    void borraDeLosDosYNuncaFalla() throws IOException {
        String url = storage.guardar(1, "productos", jpg(1200, 900)), otra = storage.guardar(1, "productos", jpg(300, 200));
        storage.servir(clave(url).replace(".jpg", "-400.jpg"));

        storage.borrar(url);
        assertThat(bucket.fotos).containsOnlyKeys(clave(otra));
        assertThat(archivos()).containsExactly(storage.ruta(otra));

        bucket.caido = true;
        storage.borrar(otra);
        assertThat(archivos()).as("del disco sí se borra").isEmpty();
    }

    @Test
    void borraDelBucketLaFotoQueYaNoEstaEnElDisco() throws IOException {
        String url = storage.guardar(1, "productos", jpg(300, 200));
        Files.delete(storage.ruta(url));
        Files.delete(storage.ruta(url).getParent());

        storage.borrar(url);
        assertThat(bucket.fotos).isEmpty();
    }

    @Test
    void soloLePideAlBucketNombresDeFotosPropias() {
        for (String pedido : List.of("1/productos/otra.jpg", "secreto.txt", "../1/productos/x.jpg",
                "1/productos/00000000-0000-0000-0000-000000000000.png",
                "1/productos/00000000-0000-0000-0000-000000000000-999.jpg")) {
            assertThat(storage.servir(pedido)).isEqualTo(pedido);
        }
        assertThat(bucket.pedidas).isEmpty();
    }

    @Test
    void laFotoQueNoEstaEnNingunLadoNoExiste() throws IOException {
        String url = StorageService.URL_PREFIX + "1/productos/00000000-0000-0000-0000-000000000000.jpg";

        assertThat(storage.original(url)).isNull();
        assertThat(storage.version(url, 400)).isNull();
        bucket.caido = true;
        assertThat(storage.original(url)).isNull();
        assertThat(archivos()).isEmpty();
    }

    private static String clave(String url) {
        return url.substring(StorageService.URL_PREFIX.length());
    }

    private List<Path> archivos() throws IOException {
        try (Stream<Path> s = Files.walk(raiz)) {
            return s.filter(Files::isRegularFile).toList();
        }
    }

    private static byte[] jpg(int ancho, int alto) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(ancho, alto, BufferedImage.TYPE_INT_RGB), "jpg", out);
        return out.toByteArray();
    }

    /** Un bucket en memoria con las tres operaciones que usa la aplicación. */
    private static class Bucket implements S3Client {
        final Map<String, byte[]> fotos = new HashMap<>();
        final List<String> tipos = new ArrayList<>(), pedidas = new ArrayList<>();
        boolean caido;

        private void responder() {
            if (caido) throw SdkClientException.create("sin conexión con S3");
        }

        @Override
        public PutObjectResponse putObject(PutObjectRequest pedido, RequestBody cuerpo) {
            responder();
            try (var datos = cuerpo.contentStreamProvider().newStream()) {
                fotos.put(pedido.key(), datos.readAllBytes());
            } catch (IOException e) {
                throw SdkClientException.create("no se pudo leer la foto", e);
            }
            tipos.add(pedido.contentType());
            return PutObjectResponse.builder().build();
        }

        @Override
        public <T> T getObject(GetObjectRequest pedido, ResponseTransformer<GetObjectResponse, T> salida) {
            pedidas.add(pedido.key());
            responder();
            byte[] foto = fotos.get(pedido.key());
            if (foto == null) throw NoSuchKeyException.builder().message("no existe").build();
            GetObjectResponse respuesta = GetObjectResponse.builder().contentLength((long) foto.length).build();
            try {
                return salida.transform(respuesta, AbortableInputStream.create(new ByteArrayInputStream(foto)));
            } catch (Exception e) {
                throw SdkClientException.create("no se pudo entregar la foto", e);
            }
        }

        @Override
        public DeleteObjectResponse deleteObject(DeleteObjectRequest pedido) {
            responder();
            fotos.remove(pedido.key());
            return DeleteObjectResponse.builder().build();
        }

        @Override
        public String serviceName() {
            return "s3";
        }

        @Override
        public void close() {
        }
    }
}
