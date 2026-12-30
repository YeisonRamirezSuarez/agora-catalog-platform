package com.agora.catalog.storage;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

import java.io.IOException;
import java.time.Duration;

/**
 * Sirve las fotos subidas y sus versiones livianas ({@link StorageService#servir}). Los nombres son aleatorios y nunca
 * cambian: caché de un año.
 */
@Configuration
public class StorageWebConfig implements WebMvcConfigurer {

    private final StorageService storage;

    public StorageWebConfig(StorageService storage) {
        this.storage = storage;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/uploads/**")
                .addResourceLocations(storage.root().toUri().toString())
                .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .resourceChain(false)
                .addResolver(new PathResourceResolver() {
                    @Override
                    protected Resource getResource(String ruta, Resource carpeta) throws IOException {
                        return super.getResource(storage.servir(ruta), carpeta);
                    }
                });
    }
}
