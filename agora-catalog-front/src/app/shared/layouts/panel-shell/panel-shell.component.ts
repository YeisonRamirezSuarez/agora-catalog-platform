import {booleanAttribute, Component, computed, HostListener, inject, input, signal} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {IsActiveMatchOptions, RouterLink, RouterLinkActive} from '@angular/router';

import {AuthService} from '@app/core/services/auth.service';
import {Modulo, NegocioService} from '@app/core/services/negocio.service';
import {version} from '@app/shared/utils/foto';

export interface PanelLink {
  label: string;
  path: string;
  /** Trazo del ícono (24 × 24). */
  icono: string;
  /** Va fijo en el menú de abajo del celular; los demás, en «Más». */
  fijo?: boolean;
  /** El botón central del menú de abajo. */
  centro?: string;
  /** Solo se muestra si el negocio tiene este módulo encendido. */
  modulo?: Modulo;
}

/** Las dos primeras iniciales: «Salsamentaria Javier» es SJ. */
export function iniciales(nombre: string): string {
  return nombre.trim().split(/\s+/).slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('');
}

/**
 * Marco del panel. En computador, una sola franja con el negocio, los enlaces y la cuenta; en celular, el menú de
 * abajo con «Más». `vitrina`: la pantalla va sobre el salón oscuro (si no, sobre una hoja de papel).
 * `consola`: la pantalla pone su propia consola abajo y el menú se abre desde arriba.
 */
@Component({
  selector: 'app-panel-shell',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="salon print:!block">
      <header class="sticky top-0 z-30 bg-ink print:hidden">
        <div [class.!max-w-none]="ancho()" class="cabeza mx-auto max-w-[1560px]">
          <span class="flex min-w-0 items-center gap-3">
            @if (consola()) {
              <button type="button" class="btn btn-noche size-11 shrink-0 p-0 lg:hidden" aria-label="Abrir menú" (click)="menu.set(true)">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
              </button>
            }
            @if (negocio.negocio(); as n) {
              @if (n.logoUrl) {
                <img [src]="version(n.logoUrl, 200)" alt="" width="44" height="44" class="size-9 shrink-0 rounded-xl object-cover lg:size-11">
              } @else {
                <span class="sello-negocio hidden lg:grid" aria-hidden="true">{{ iniciales(n.nombre) }}</span>
              }
              <span class="min-w-0 leading-tight">
                <span class="block truncate font-display text-lg font-semibold text-white lg:text-[19px]">{{ n.nombre }}</span>
                <a class="catalogo-enlace hidden lg:inline-flex" [href]="n.linkPublico" target="_blank" rel="noopener">Ver mi catálogo
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>
                </a>
              </span>
            } @else {
              <img src="assets/images/brand/logo-white.svg" alt="Agorá Catalog" width="123" height="26">
              <span class="hidden text-sm text-night-muted sm:inline">{{ subtitle() }}</span>
            }
          </span>
          <nav class="placas hidden lg:flex" aria-label="Menú">
            @for (link of visibles(); track link.path) {
              <a class="placa" [routerLink]="link.path" routerLinkActive="activa" [routerLinkActiveOptions]="exacta" ariaCurrentWhenActive="page">{{ link.label }}</a>
            }
          </nav>
          @if (negocio.negocio(); as n) {
            <a class="link-noche inline-flex min-h-11 shrink-0 items-center text-sm lg:hidden" [href]="n.linkPublico" target="_blank" rel="noopener">Ver <span class="hidden sm:inline">&nbsp;mi&nbsp;</span><span class="sm:hidden">&nbsp;</span>catálogo</a>
          }
          <div class="relative hidden shrink-0 lg:block" (click)="$event.stopPropagation()">
            <button type="button" class="cuenta" [attr.aria-expanded]="cuenta()" aria-controls="menu-cuenta" [attr.aria-label]="'Cuenta de ' + (auth.usuario()?.nombre ?? '')" (click)="cuenta.set(!cuenta())">
              <span class="persona" aria-hidden="true">{{ iniciales(auth.usuario()?.nombre ?? '') }}</span>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="transition-transform" [class.rotate-180]="cuenta()"><path d="m6 9 6 6 6-6"/></svg>
            </button>
            @if (cuenta()) {
              <div id="menu-cuenta" class="menu-cuenta">
                <span class="block truncate font-display text-lg font-semibold">{{ auth.usuario()?.nombre }}</span>
                <span class="block truncate text-sm text-muted">{{ auth.usuario()?.email }}</span>
                <button type="button" class="btn mt-4 min-h-11 w-full" (click)="auth.logout()">Salir</button>
              </div>
            }
          </div>
        </div>
      </header>

      @if (vitrina()) {
        <main class="mx-auto w-full max-w-[1560px] px-4 pb-36 pt-5 sm:px-8 lg:pb-16 lg:pt-8" [class]="ancho() ? 'lg:!max-w-none lg:!p-0' : ''"><ng-container [ngTemplateOutlet]="contenido" /></main>
      } @else {
        <main class="mx-auto w-full max-w-6xl px-2 pb-32 pt-3 sm:px-6 lg:pb-16 lg:pt-8 print:p-0">
          <div class="pliego px-4 py-6 sm:px-8 sm:py-9 lg:min-h-[calc(100dvh-168px)] print:p-0"><ng-container [ngTemplateOutlet]="contenido" /></div>
        </main>
      }
      <ng-template #contenido><ng-content /></ng-template>

      @if (!consola()) {
        <nav class="muelle lg:hidden print:!hidden" aria-label="Menú">
          @for (link of fijos().slice(0, 2); track link.path) {
            <a [routerLink]="link.path" routerLinkActive="activa" [routerLinkActiveOptions]="exacta" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="link.icono"/></svg>{{ link.label }}
            </a>
          }
          @if (centro(); as link) {
            <a class="vender" [routerLink]="link.path">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="link.icono"/></svg>{{ link.centro }}
            </a>
          }
          @for (link of fijos().slice(2, 3); track link.path) {
            <a [routerLink]="link.path" routerLinkActive="activa" [routerLinkActiveOptions]="exacta" ariaCurrentWhenActive="page">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="link.icono"/></svg>{{ link.label }}
            </a>
          }
          <button type="button" [attr.aria-expanded]="menu()" (click)="menu.set(true)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>Más
          </button>
        </nav>
      }

      @if (menu()) {
        <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/65 lg:hidden" (click)="$event.target === $event.currentTarget ? menu.set(false) : null">
          <div class="hoja-noche" role="dialog" aria-modal="true" aria-label="Menú del panel">
            <nav class="grid grid-cols-3 gap-2" aria-label="Menú completo">
              @for (link of visibles(); track link.path) {
                <a class="grid min-h-[92px] content-center justify-items-center gap-2 rounded-2xl bg-white/5 px-1 text-center text-[15px] font-semibold leading-tight text-night-text no-underline"
                   [routerLink]="link.path" routerLinkActive="!bg-[#F6F2EA] !text-ink" [routerLinkActiveOptions]="exacta" ariaCurrentWhenActive="page" (click)="menu.set(false)">
                  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="link.icono"/></svg>{{ link.label }}
                </a>
              }
            </nav>
            <div class="mt-5 flex items-center justify-between gap-3 border-t border-white/15 pt-4">
              <span class="min-w-0">
                <span class="block truncate font-semibold text-white">{{ auth.usuario()?.nombre }}</span>
                <span class="block truncate text-sm text-night-muted">{{ auth.usuario()?.email }}</span>
              </span>
              <span class="flex shrink-0 gap-2">
                <button type="button" class="btn btn-noche" (click)="auth.logout()">Salir</button>
                <button type="button" class="btn btn-noche" (click)="menu.set(false)">Cerrar</button>
              </span>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class PanelShellComponent {
  readonly auth = inject(AuthService);
  readonly negocio = inject(NegocioService);
  readonly subtitle = input('');
  readonly links = input<PanelLink[]>([]);
  readonly vitrina = input(false, {transform: booleanAttribute});
  /** En computador, la pantalla ocupa todo el ancho sin márgenes. */
  readonly ancho = input(false, {transform: booleanAttribute});
  readonly consola = input(false, {transform: booleanAttribute});
  readonly menu = signal(false);
  readonly cuenta = signal(false);
  readonly iniciales = iniciales;
  readonly version = version;
  /** El enlace sigue activo aunque la dirección lleve parámetros (?carro=1). */
  readonly exacta: IsActiveMatchOptions = {paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored'};
  /** Los enlaces que el negocio puede usar: los de un módulo, solo si lo tiene. */
  readonly visibles = computed(() => this.links().filter(l => !l.modulo || this.negocio.tiene(l.modulo)));
  readonly fijos = computed(() => this.visibles().filter(l => l.fijo).slice(0, 3));
  readonly centro = computed(() => this.visibles().find(l => l.centro) ?? null);

  constructor() {
    this.negocio.cargar();
  }

  @HostListener('document:click')
  cerrarCuenta(): void {
    this.cuenta.set(false);
  }

  @HostListener('document:keydown.escape')
  cerrarMenu(): void {
    this.menu.set(false);
    this.cerrarCuenta();
  }
}
