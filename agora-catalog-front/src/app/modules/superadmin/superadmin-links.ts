import {PanelLink} from '@app/shared/layouts/panel-shell/panel-shell.component';

/** Menú del super admin, el mismo en todas sus pantallas. */
export const SUPERADMIN_LINKS: PanelLink[] = [
  {label: 'Solicitudes', path: '/superadmin/solicitudes', icono: 'M9 4h6v3H9V4ZM7 5.5H5V21h14V5.5h-2M8.5 13l2.5 2.5 4.5-5', fijo: true},
  {label: 'Empresas', path: '/superadmin', icono: 'M4 21V4h10v17M14 9h6v12M8 8h2M8 12h2M8 16h2M2 21h20', fijo: true},
  {label: 'Correo', path: '/superadmin/correo', icono: 'M3 6h18v12H3V6Zm0 1 9 7 9-7', fijo: true},
];
