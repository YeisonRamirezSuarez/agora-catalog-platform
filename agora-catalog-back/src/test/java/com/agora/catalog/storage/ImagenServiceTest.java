package com.agora.catalog.storage;

import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.lang.management.ManagementFactory;
import java.util.Base64;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Cómo queda guardada una foto: derecha, sin agrandarse y comprimida. */
class ImagenServiceTest {

    private final ImagenService imagenes = new ImagenService();

    /** El celular guarda acostada la foto que se toma de pie y anota en el EXIF que hay que girarla (orientación 6). */
    @Test
    void unaFotoDeCelularTomadaDePieQuedaDerecha() throws IOException {
        BufferedImage derecha = imagenes.leer(conOrientacion(guardar(mitades(BufferedImage.TYPE_INT_RGB), "jpg"), 6));

        assertThat(List.of(derecha.getWidth(), derecha.getHeight())).containsExactly(40, 60);
        assertThat(esRojo(derecha, 20, 10)).as("la mitad izquierda queda arriba").isTrue();
        assertThat(esRojo(derecha, 20, 50)).isFalse();
    }

    @Test
    void unaFotoGrandeDePieQuedaEn1200YSuMiniaturaEn400() throws IOException {
        BufferedImage acostada = new BufferedImage(3000, 2000, BufferedImage.TYPE_INT_RGB);
        byte[] foto = imagenes.producto(conOrientacion(guardar(acostada, "jpg"), 6));
        assertThat(medidas(foto)).containsExactly(800, 1200);
        assertThat(medidas(imagenes.version(foto, 400))).containsExactly(267, 400);
    }

    /** En el ZIP de fotos no hay navegador que las achique antes: abierta entera, esta ocuparía más de 200 MB. */
    @Test
    void unaFotoDe48MegapixelesNoLlenaLaMemoria() throws IOException {
        byte[] enorme = guardar(new BufferedImage(8000, 6000, BufferedImage.TYPE_BYTE_GRAY), "jpg");
        var memoria = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
        long antes = memoria.getCurrentThreadAllocatedBytes();
        byte[] foto = imagenes.producto(enorme);

        assertThat((memoria.getCurrentThreadAllocatedBytes() - antes) >> 20).as("MB usados").isLessThan(100);
        assertThat(medidas(foto)).containsExactly(1200, 900);
    }

    /** La portada se abre entera, porque el recorte viene en sus píxeles: el límite es menor que el de un producto. */
    @Test
    void laFotoQueSeAbreEnteraMideMaximo4000PorLado() throws IOException {
        byte[] ancha = guardar(new BufferedImage(4001, 10, BufferedImage.TYPE_INT_RGB), "jpg");
        assertThatThrownBy(() -> imagenes.leer(ancha)).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("4000 px por lado");
        assertThat(medidas(imagenes.producto(ancha))).containsExactly(1200, 3);
    }

    @Test
    void unPngConPaletaConservaSusColoresYLoTransparenteQuedaBlanco() throws IOException {
        BufferedImage paleta = imagenes.leer(guardar(mitades(BufferedImage.TYPE_BYTE_INDEXED), "png"));
        assertThat(new Color(paleta.getRGB(10, 20))).isEqualTo(Color.RED);
        assertThat(new Color(paleta.getRGB(50, 20))).isEqualTo(Color.BLUE);

        BufferedImage vacia = imagenes.leer(guardar(new BufferedImage(20, 20, BufferedImage.TYPE_INT_ARGB), "png"));
        assertThat(new Color(vacia.getRGB(10, 10))).isEqualTo(Color.WHITE);
    }

    @Test
    void leeWebp() {
        BufferedImage img = imagenes.leer(Base64.getDecoder().decode("UklGRoQAAABXRUJQVlA4IHgAAACQBgCdASo8ACgAPm00lUckIyIhKqgAgA2JYwDQyQA/ADTAfgBRgPwArQD+AZQB+gAEkVV2pjo9SycLJT4AAP7wm0FphSR7XXkdvyA/5Af/x85raJpo0Q25lXOhkZorQ1VdS8uupXpFsPTQ6B6PT/WpZ/GQH2yUAAA="));
        assertThat(List.of(img.getWidth(), img.getHeight())).containsExactly(60, 40);
        assertThat(esRojo(img, 10, 20)).isTrue();
    }

    /** Agrandarla solo la haría más pesada: el navegador la estira igual. */
    @Test
    void elRecorteNoAgrandaUnaFotoPequena() throws IOException {
        BufferedImage foto = new BufferedImage(1600, 800, BufferedImage.TYPE_INT_RGB);
        assertThat(medidas(imagenes.recortar(foto, new ImagenService.Recorte(0, 0, 1600, 754), 3200, 1508, false))).containsExactly(1600, 754);
        assertThat(medidas(imagenes.recortar(foto, new ImagenService.Recorte(0, 0, 800, 800), 512, 512, true))).containsExactly(512, 512);
        assertThat(medidas(imagenes.recortar(foto, new ImagenService.Recorte(0, 0, 1, 1), 3200, 1508, false))).containsExactly(1, 1);
    }

    /** El JPG progresivo pesa menos con la misma calidad y, con datos lentos, se ve completo antes. */
    @Test
    void lasFotosSeGuardanEnJpgProgresivo() throws IOException {
        byte[] png = guardar(mitades(BufferedImage.TYPE_INT_RGB), "png");
        byte[] foto = imagenes.producto(png);
        assertThat(progresivo(foto)).isTrue();
        assertThat(progresivo(imagenes.version(foto, 400))).isTrue();
        assertThat(progresivo(imagenes.recortar(imagenes.leer(png), new ImagenService.Recorte(0, 0, 40, 40), 20, 20, false))).isTrue();
    }

    /** 60 × 40: la mitad izquierda roja y la derecha azul. */
    private static BufferedImage mitades(int tipo) {
        BufferedImage img = new BufferedImage(60, 40, tipo);
        Graphics2D g = img.createGraphics();
        g.setColor(Color.RED);
        g.fillRect(0, 0, 30, 40);
        g.setColor(Color.BLUE);
        g.fillRect(30, 0, 30, 40);
        g.dispose();
        return img;
    }

    private static byte[] guardar(BufferedImage img, String formato) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        assertThat(ImageIO.write(img, formato, out)).isTrue();
        return out.toByteArray();
    }

    /** El mismo JPG con el dato EXIF de orientación, como lo escribe la cámara de un celular. */
    private static byte[] conOrientacion(byte[] jpg, int orientacion) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(jpg, 0, 2);
        out.write(new byte[]{(byte) 0xFF, (byte) 0xE1, 0, 34, 'E', 'x', 'i', 'f', 0, 0, 'M', 'M', 0, 42, 0, 0, 0, 8,
                0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, (byte) orientacion, 0, 0, 0, 0, 0, 0});
        out.write(jpg, 2, jpg.length - 2);
        return out.toByteArray();
    }

    private static boolean esRojo(BufferedImage img, int x, int y) {
        Color c = new Color(img.getRGB(x, y));
        return c.getRed() > 200 && c.getBlue() < 60;
    }

    private static List<Integer> medidas(byte[] jpg) throws IOException {
        BufferedImage img = ImageIO.read(new ByteArrayInputStream(jpg));
        return List.of(img.getWidth(), img.getHeight());
    }

    /** Un JPG progresivo lleva la marca SOF2 (FF C2) en vez de SOF0. */
    private static boolean progresivo(byte[] jpg) {
        for (int i = 2; i + 3 < jpg.length; i += 2 + ((jpg[i + 2] & 0xFF) << 8 | jpg[i + 3] & 0xFF)) {
            if ((jpg[i + 1] & 0xFF) == 0xC2) return true;
            if ((jpg[i + 1] & 0xFF) == 0xDA) return false;
        }
        return false;
    }
}
