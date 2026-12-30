package com.agora.catalog.catalogopublico.service;

import com.agora.catalog.catalogopublico.dto.response.CatalogoPublicoResponse.Negocio;
import com.agora.catalog.catalogopublico.repository.CatalogoPublicoRepository;
import com.agora.catalog.catalogopublico.repository.CatalogoPublicoRepository.EmpresaPublica;
import com.agora.catalog.catalogopublico.repository.CatalogoPublicoRepository.ProductoFila;
import com.agora.catalog.producto.service.ReglasProducto;
import com.agora.catalog.storage.StorageService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.io.IOException;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.Clock;
import java.time.LocalDate;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import java.util.regex.Pattern;

/**
 * La página {@code /c/{slug}-{hash}} (ESPECIFICACION.md §5). WhatsApp y las redes no ejecutan
 * JavaScript: para mostrar la vista previa del link necesitan las etiquetas Open Graph en el HTML.
 * Se devuelve el {@code index.html} del front con esas etiquetas escritas en el marcador
 * {@code <!--og-->}; Angular arranca igual en el navegador.
 */
@Slf4j
@Service
public class PaginaPublicaService {

    /** {@code status} 301 lleva {@code location}; el resto lleva {@code html}. */
    public record Pagina(int status, String location, String html) {
    }

    private static final Pattern HASH = Pattern.compile("[a-z0-9]{1,32}");
    private static final String MARCADOR = "<!--og-->";
    private static final String TITULO = "<title>Agorá Catalog</title>";
    private static final String DESCRIPCION = "Mira el catálogo y haz tu pedido por WhatsApp.";
    /** Imagen de Agorá Catalog (public/ del front) para el negocio sin portada ni logo. */
    private static final String IMAGEN_POR_DEFECTO = "/og-default.jpg";
    private static final String APP = "<app-root></app-root>";
    /**
     * Mientras baja la aplicación se ve el nombre del negocio y no una página en blanco. El catálogo la quita cuando se
     * dibuja (catalogo-shell.component.ts); si pasan 15 segundos, dice qué hacer. Colores y letra de catalogo.css. Los
     * textos esperan con visibility y no solo con opacity: así un lector de pantalla tampoco los lee antes de tiempo.
     */
    private static final String CARGA = """

            <style>
              #carga{position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:10px;padding:24px;background:#F7F1E6;color:#6F655A;font:15px/1.45 Onest,system-ui,sans-serif;text-align:center}
              #carga b{max-width:16em;color:#211C16;font:600 30px/1.15 'Playfair Display',Georgia,serif;overflow-wrap:anywhere}
              #carga span{animation:carga .3s .6s both}
              #carga span + span{max-width:24em;animation-delay:15s}
              @keyframes carga{from{opacity:0;visibility:hidden}}
            </style>
            <div id="carga" role="status"><b>%s</b><span>Cargando el catálogo…</span><span>Está tardando más de lo normal. Revisa tu conexión y recarga la página.</span></div>
            """;

    private final CatalogoPublicoRepository repository;
    private final StorageService storage;
    private final Clock clock;
    private final String baseUrl;
    private final String indexPath;

    public PaginaPublicaService(CatalogoPublicoRepository repository, StorageService storage, Clock clock,
                                @Value("${settings.frontend-url}") String baseUrl,
                                @Value("${settings.front-index-path:}") String indexPath) {
        this.repository = repository;
        this.storage = storage;
        this.clock = clock;
        this.baseUrl = baseUrl.replaceAll("/+$", "");
        this.indexPath = indexPath;
    }

    /**
     * @param slugHash lo que va después de {@code /c/}; la empresa se busca solo por el hash (lo que
     *                 sigue al último guion), así un link con el slug viejo sigue sirviendo
     * @param resto    subpágina ({@code /catalogo}) y query string, que se conservan al redirigir
     * @param productoId el {@code ?p=} de un producto compartido: la vista previa es la de ese producto
     */
    public Pagina pagina(String slugHash, String resto, Long productoId) {
        Optional<String> index = index();
        if (index.isEmpty()) {
            return new Pagina(503, null, "<!doctype html><meta charset=\"utf-8\"><p>El catálogo no está disponible en este momento.</p>");
        }
        String hash = slugHash.substring(slugHash.lastIndexOf('-') + 1);
        Optional<EmpresaPublica> empresa = HASH.matcher(hash).matches() ? repository.findEmpresaActiva(hash) : Optional.empty();
        // Sin negocio, Angular pide el catálogo, recibe 404 y muestra "Catálogo no disponible".
        if (empresa.isEmpty()) return new Pagina(404, null, index.get());

        Negocio n = empresa.get().negocio();
        String actual = n.slug() + "-" + n.publicHash();
        if (!actual.equals(slugHash)) return new Pagina(301, "/c/" + actual + resto, null);
        // Un producto que no existe, es de otro negocio o está oculto: la vista previa es la del negocio.
        Optional<ProductoFila> producto = productoId == null ? Optional.empty()
                : repository.findProducto(empresa.get().id(), productoId, empresa.get().mostrarAgotados());
        if (producto.isPresent()) {
            ProductoFila p = producto.get();
            return new Pagina(200, null, conEtiquetas(index.get(), n, p.nombre() + " · " + n.nombre(), descripcion(n, p),
                    p.imagenUrl() != null ? p.imagenUrl() : imagen(n), baseUrl + "/c/" + actual + "/catalogo?p=" + p.id(),
                    p.imagenUrl()));
        }
        return new Pagina(200, null, conEtiquetas(index.get(), n, n.nombre(), primero(n.portadaSubtitulo(), n.lema(), DESCRIPCION),
                imagen(n), baseUrl + "/c/" + actual, null));
    }

    /** "$14.900 (antes $16.800) · Paquete x 5 · Receta tradicional": el precio solo si el negocio los muestra. */
    private String descripcion(Negocio n, ProductoFila p) {
        String precio = null;
        if (n.mostrarPrecios()) {
            boolean oferta = ReglasProducto.ofertaVigente(p.precioOferta(), p.ofertaDesde(), p.ofertaHasta(), LocalDate.now(clock));
            precio = oferta ? cop(p.precioOferta()) + " (antes " + cop(p.precio()) + ")" : cop(p.precio());
        }
        String texto = Stream.of(precio, p.presentacion(), p.descripcion())
                .filter(v -> v != null && !v.isBlank()).map(String::trim).collect(Collectors.joining(" · "));
        return primero(texto, n.lema(), DESCRIPCION);
    }

    private static String cop(BigDecimal valor) {
        return "$" + NumberFormat.getIntegerInstance(Locale.forLanguageTag("es-CO")).format(valor);
    }

    private String conEtiquetas(String index, Negocio n, String titulo, String descripcion, String imagen, String url,
                                String fotoProducto) {
        StringBuilder og = new StringBuilder()
                .append(meta("og:type", "website"))
                .append(meta("og:site_name", "Agorá Catalog"))
                .append(meta("og:locale", "es_CO"))
                .append(meta("og:title", titulo))
                .append(meta("og:description", descripcion))
                .append(meta("og:url", url));
        og.append(meta("og:image", baseUrl + imagen));
        if (imagen.equals(IMAGEN_POR_DEFECTO)) {
            og.append(meta("og:image:width", "1200")).append(meta("og:image:height", "630"));
        }
        // Los datos y la foto que se ve primero (el producto compartido o la portada) se piden junto con el JavaScript, no
        // después de que arranque Angular. Van con la misma URL y los mismos tamaños que pide el front (tamanos() en
        // catalogo.util.ts); si no, se bajarían dos veces.
        og.append("<link rel=\"preload\" as=\"fetch\" crossorigin href=\"/api/public/catalogos/").append(n.publicHash()).append("\">\n");
        if (fotoProducto != null) {
            og.append("<link rel=\"preload\" as=\"image\" href=\"").append(esc(fotoProducto)).append("\">\n");
        } else if (n.portadaUrl() != null) {
            String portada = esc(n.portadaUrl()), base = portada.replaceFirst("\\.jpg$", "");
            og.append("<link rel=\"preload\" as=\"image\" imagesizes=\"100vw\" imagesrcset=\"%s-1200.jpg 1200w, %s-2000.jpg 2000w, %s 3200w\">\n"
                    .formatted(base, base, portada));
        }
        og.append("<meta name=\"twitter:card\" content=\"summary_large_image\">\n");
        og.append("<meta name=\"description\" content=\"").append(esc(descripcion)).append("\">\n");
        return index.replace(TITULO, "<title>" + esc(titulo) + "</title>")
                .replace(MARCADOR, og.toString())
                .replace(APP, APP + CARGA.formatted(esc(n.nombre())));
    }

    /**
     * La portada en 1200 px (WhatsApp no muestra imágenes pesadas; es la misma que ve el celular); sin portada, el
     * logo, que ya es chico; sin ninguno de los dos, la imagen de Agorá Catalog.
     */
    private String imagen(Negocio n) {
        String portada = storage.version(n.portadaUrl(), 1200);
        if (portada != null) return portada;
        return n.logoUrl() != null ? n.logoUrl() : IMAGEN_POR_DEFECTO;
    }

    /** Se lee en cada visita: es pequeño y así un build nuevo del front se ve sin reiniciar la API. */
    private Optional<String> index() {
        if (indexPath.isBlank()) {
            log.error("[OG] Falta FRONT_INDEX_PATH: /c/ no puede devolver la página del catálogo");
            return Optional.empty();
        }
        try {
            return Optional.of(Files.readString(Path.of(indexPath)));
        } catch (IOException e) {
            log.error("[OG] No se pudo leer FRONT_INDEX_PATH={}: {}", indexPath, e.getMessage());
            return Optional.empty();
        }
    }

    private static String meta(String propiedad, String valor) {
        return "<meta property=\"" + propiedad + "\" content=\"" + esc(valor) + "\">\n";
    }

    /** Solo los caracteres especiales de HTML: las tildes van tal cual (la página es UTF-8). */
    private static String esc(String s) {
        return HtmlUtils.htmlEscape(s, "UTF-8");
    }

    private static String primero(String... valores) {
        for (String v : valores) if (v != null && !v.isBlank()) return v.replace('\n', ' ').trim();
        return "";
    }
}
