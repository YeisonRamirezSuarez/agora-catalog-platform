package com.agora.catalog.storage;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

/** Versiones livianas de las fotos: cuáles se crean, cuáles no y quién las borra. */
class StorageServiceTest {

    @TempDir
    private Path raiz;
    private StorageService storage;

    @BeforeEach
    void crear() {
        storage = new StorageService(raiz.toString(), "", new ImagenService());
    }

    @Test
    void creaLaVersionLivianaLaPrimeraVezYBorrarSeLaLleva() throws IOException {
        String url = storage.guardar(1, "portada", jpg(3200, 1508)), foto = relativa(url);

        assertThat(storage.servir(foto + "-1200.jpg")).isEqualTo(foto + "-1200.jpg");
        assertThat(storage.version(url, 400)).isEqualTo(url.replace(".jpg", "-400.jpg"));

        BufferedImage liviana = ImageIO.read(raiz.resolve(foto + "-1200.jpg").toFile());
        assertThat(List.of(liviana.getWidth(), liviana.getHeight())).containsExactly(1200, 566);
        assertThat(archivos()).as("sin temporales").hasSize(3);

        String otra = storage.guardar(1, "portada", jpg(300, 200));
        storage.borrar(url);
        assertThat(archivos()).containsExactly(storage.ruta(otra));
    }

    @Test
    void soloLosTamanosDelCatalogoYSoloDeLaFotoOriginal() throws IOException {
        String foto = relativa(storage.guardar(1, "productos", jpg(1200, 900)));
        storage.servir(foto + "-400.jpg");

        for (String pedido : List.of(foto + "-999.jpg", foto + "-400-400.jpg", foto + "-400-200.jpg", "1/productos/no-existe-400.jpg")) {
            assertThat(storage.servir(pedido)).isEqualTo(pedido);
        }
        assertThat(archivos()).hasSize(2);
    }

    @Test
    void siNoSePuedeAchicarSaleLaFotoOriginal() throws IOException {
        String foto = relativa(storage.guardar(1, "productos", "esto no es una foto".getBytes()));

        assertThat(storage.servir(foto + "-400.jpg")).isEqualTo(foto + ".jpg");
        assertThat(archivos()).as("sin temporales").hasSize(1);
    }

    /** "1/portada/<uuid>", sin el prefijo público ni la extensión. */
    private static String relativa(String url) {
        return url.substring(StorageService.URL_PREFIX.length()).replace(".jpg", "");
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
}
