package com.agora.catalog.storage;

import net.coobird.thumbnailator.Thumbnails;
import org.springframework.stereotype.Service;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;

/**
 * Lee y prepara las fotos que suben los negocios. Entrada JPG, PNG o WebP; salida siempre JPG.
 *
 * <p><b>Por qué se miden antes de decodificar.</b> Un PNG de pocos MB puede declarar 20 000 × 20 000
 * píxeles y ocupar gigas de RAM al abrirse: una sola foto así tumbaría la API de todas las empresas.
 * El ancho y el alto se leen de la cabecera ({@link ImageReader#getWidth}) y se rechaza antes de leer
 * un solo píxel.
 */
@Service
public class ImagenService {

    public static final long MAX_BYTES = 5L * 1024 * 1024;
    public static final int MAX_LADO = 8000;
    /** La que se recorta se abre entera, porque el recorte viene en sus píxeles; el panel la manda de este tamaño como mucho. */
    private static final int MAX_LADO_ENTERA = 4000;
    private static final Set<String> FORMATOS = Set.of("jpeg", "png", "webp");
    /** Medida con fotos reales de productos: pesa 19 % menos que 0.85 y no se distingue ni al doble de tamaño. */
    private static final float CALIDAD = 0.80f;

    static {
        // Con poca memoria libre, Thumbnailator salta píxeles al abrir una foto que mide el doble o más de lo que se le pide.
        System.setProperty("thumbnailator.conserveMemoryWorkaround", "true");
    }

    /** Rectángulo de recorte en píxeles de la imagen original. */
    public record Recorte(int x, int y, int ancho, int alto) {
    }

    /** Valida tamaño, formato y dimensiones, y recién entonces decodifica. */
    public BufferedImage leer(byte[] archivo) {
        return leer(archivo, MAX_LADO_ENTERA, MAX_LADO_ENTERA);
    }

    /** Igual, y la entrega con el lado mayor en {@code lado} como mucho: abierta en grande ocuparía varias veces más memoria. */
    private static BufferedImage leer(byte[] archivo, int maximo, int lado) {
        if (archivo == null || archivo.length == 0) {
            throw new IllegalArgumentException("Elige una foto");
        }
        if (archivo.length > MAX_BYTES) {
            throw new IllegalArgumentException("La foto pesa más de 5 MB. Elige una más liviana.");
        }
        try (ImageInputStream in = ImageIO.createImageInputStream(new ByteArrayInputStream(archivo))) {
            Iterator<ImageReader> readers = in == null ? null : ImageIO.getImageReaders(in);
            if (readers == null || !readers.hasNext()) {
                throw new IllegalArgumentException("El archivo no es una foto JPG, PNG o WebP");
            }
            ImageReader reader = readers.next();
            try {
                String formato = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!FORMATOS.contains(formato)) {
                    throw new IllegalArgumentException("El archivo no es una foto JPG, PNG o WebP");
                }
                reader.setInput(in, true, true);
                int ancho = reader.getWidth(0), alto = reader.getHeight(0);
                if (ancho > maximo || alto > maximo) {
                    throw new IllegalArgumentException("La foto mide " + ancho + " × " + alto
                            + " px; el máximo es " + maximo + " px por lado.");
                }
                // Thumbnailator gira la foto como lo anota el celular (EXIF); ImageIO dejaría acostada la que se toma de pie.
                return aRgb(Thumbnails.of(new ByteArrayInputStream(archivo)).imageType(BufferedImage.TYPE_INT_ARGB)
                        .scale(Math.min(1, (double) lado / Math.max(ancho, alto))).asBufferedImage());
            } finally {
                reader.dispose();
            }
        } catch (IOException e) {
            throw new IllegalArgumentException("No pudimos leer la foto. Prueba con otra.", e);
        }
    }

    /**
     * Foto de un producto o de una colección, en JPG de hasta 1200 px. La abre al doble de eso: así una enorme no llena
     * la memoria y no se notan los píxeles que se salte.
     */
    public byte[] producto(byte[] archivo) {
        return jpg(ajustar(leer(archivo, MAX_LADO, 2400), 1200));
    }

    /**
     * Recorta y lleva a la medida pedida, o a los píxeles que tenga el recorte si son menos: agrandarlo solo lo haría
     * más pesado. Con {@code puedeSalirse} (el logo alejado para que entre completo) lo que queda fuera de la imagen
     * se rellena de blanco; si no, el recorte debe quedar dentro.
     */
    public byte[] recortar(BufferedImage img, Recorte r, int anchoMax, int altoMax, boolean puedeSalirse) {
        if (r.ancho() <= 0 || r.alto() <= 0) {
            throw new IllegalArgumentException("El recorte no es válido");
        }
        boolean dentro = r.x() >= 0 && r.y() >= 0 && r.x() + r.ancho() <= img.getWidth() && r.y() + r.alto() <= img.getHeight();
        if (!dentro && !puedeSalirse) {
            throw new IllegalArgumentException("El recorte se sale de la foto");
        }
        if (r.ancho() > MAX_LADO * 2 || r.alto() > MAX_LADO * 2) {
            throw new IllegalArgumentException("El recorte es demasiado grande");
        }
        double reduccion = Math.min(1, (double) r.ancho() / anchoMax);
        int anchoFinal = Math.max(1, (int) Math.round(anchoMax * reduccion)), altoFinal = Math.max(1, (int) Math.round(altoMax * reduccion));
        BufferedImage salida = new BufferedImage(anchoFinal, altoFinal, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = salida.createGraphics();
        try {
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, anchoFinal, altoFinal);
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            double escalaX = (double) anchoFinal / r.ancho(), escalaY = (double) altoFinal / r.alto();
            g.drawImage(img, (int) Math.round(-r.x() * escalaX), (int) Math.round(-r.y() * escalaY),
                    (int) Math.round(img.getWidth() * escalaX), (int) Math.round(img.getHeight() * escalaY), null);
        } finally {
            g.dispose();
        }
        return jpg(salida);
    }

    /** Una foto ya guardada, con el lado mayor en {@code lado}. Es un archivo nuestro: no pasa por {@link #leer}. */
    public byte[] version(byte[] jpgGuardado, int lado) {
        try {
            return jpg(ajustar(ImageIO.read(new ByteArrayInputStream(jpgGuardado)), lado));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Lleva el lado mayor a {@code max} sin agrandar. */
    private static BufferedImage ajustar(BufferedImage img, int max) {
        if (img.getWidth() <= max && img.getHeight() <= max) return img;
        try {
            return Thumbnails.of(img).size(max, max).asBufferedImage();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Como se guardan todas las fotos: JPG progresivo, que pesa menos y con datos lentos se ve completo antes. */
    public byte[] jpg(BufferedImage img) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        try (ImageOutputStream destino = ImageIO.createImageOutputStream(out)) {
            ImageWriteParam ajustes = writer.getDefaultWriteParam();
            ajustes.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            ajustes.setCompressionQuality(CALIDAD);
            ajustes.setProgressiveMode(ImageWriteParam.MODE_DEFAULT);
            writer.setOutput(destino);
            writer.write(null, new IIOImage(img, null, null), ajustes);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } finally {
            writer.dispose();
        }
        return out.toByteArray();
    }

    /** JPG no tiene transparencia: un PNG con fondo transparente queda sobre blanco, no sobre negro. */
    private static BufferedImage aRgb(BufferedImage img) {
        if (img.getType() == BufferedImage.TYPE_INT_RGB) return img;
        BufferedImage rgb = new BufferedImage(img.getWidth(), img.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D g = rgb.createGraphics();
        try {
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, img.getWidth(), img.getHeight());
            g.drawImage(img, 0, 0, null);
        } finally {
            g.dispose();
        }
        return rgb;
    }
}
