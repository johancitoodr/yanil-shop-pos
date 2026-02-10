
# Yanil Shop - Sistema de Ventas de Dispositivos Móviles 📱

**Tienda:** Yanil Shop  
**Paleta de colores:** Tonos rosados como color primario, con fondo claro y acentos complementarios  
**Dirección:** Calle Doctor Tejada Florentino 11, Tenares | RNC: 133366096 | Tel: +1 (809) 454-2641

---

## 🔐 1. Autenticación y Roles
- Login con email y contraseña
- **Dos roles:** Admin (acceso total) y Vendedor (solo ventas, ver inventario)
- El Admin puede crear/desactivar usuarios y asignar roles

---

## 📊 2. Dashboard Principal
- Resumen de ventas del día, semana y mes
- Total de ingresos (solo ventas cobradas, no créditos pendientes)
- Total adeudado (cuentas por cobrar activas)
- Cuentas por pagar a proveedores
- **Gráfica de productos más vendidos** (top 10)
- Gráfica de ventas por período
- Alertas de productos con stock bajo
- Acceso rápido a crear venta o pedido

---

## 🛒 3. Módulo de Ventas
- **Venta inmediata:** Se procesa y cobra al momento
- **Pedido:** Se selecciona fecha de entrega, se reserva el producto
- Búsqueda rápida de productos por nombre o código
- Carrito de venta con cantidades, precios y subtotales
- **Métodos de pago:** Efectivo, Tarjeta, Transferencia y Crédito
- **Pagos combinados:** Poder dividir el pago entre varios métodos
- **Botón para activar/desactivar ITBIS (16%)** en cada venta
- Al confirmar venta, se descuenta automáticamente del inventario

---

## 💳 4. Ventas a Crédito
- Las ventas a crédito NO se registran como ingreso hasta que se abonen
- Seguimiento de pagos parciales (abonos)
- Historial de abonos por cliente
- Estado de la cuenta: pendiente, parcialmente pagado, saldado
- Al saldar, el monto pasa a ingresos

---

## 🧾 5. Facturación
- Generación automática de factura al realizar una venta
- Datos de la tienda en la factura (nombre, dirección, RNC, teléfono)
- Detalle de productos, cantidades, precios, ITBIS (si aplica) y total
- **Ver factura en pantalla** y **descargar como PDF**
- Número de factura secuencial

---

## 📦 6. Inventario
- Catálogo de productos con: nombre, descripción, categoría, precio de compra, precio de venta, cantidad en stock, imagen
- **Categorías:** Celulares, Accesorios, Cargadores, Fundas, etc.
- **Sincronizado con ventas:** Al vender se resta del stock automáticamente
- **Alerta de stock bajo:** Configurar un mínimo por producto; cuando llegue al límite aparece una notificación/alerta
- Vista de productos disponibles vs. agotados
- Historial de movimientos de inventario (entradas y salidas)

---

## 🏢 7. Proveedores
- Registro de proveedores con: nombre, contacto, teléfono, dirección
- Asociar productos a proveedores
- Registro de compras a proveedores

---

## 💰 8. Cuentas por Pagar
- Registro de deudas con proveedores
- Estado: pendiente, parcialmente pagado, pagado
- Total adeudado a proveedores visible en dashboard
- Registrar abonos a proveedores

---

## 📥 9. Cuentas por Cobrar
- Listado de clientes con crédito activo
- Detalle de cada cuenta: monto original, abonos, saldo pendiente
- Registrar abonos de clientes
- Historial completo de pagos
- Total por cobrar visible en dashboard

---

## 👥 10. Clientes
- Registro de clientes con: nombre, teléfono, dirección
- Historial de compras por cliente
- Balance de crédito pendiente

---

## 🛡️ Backend (Supabase)
- Base de datos para productos, ventas, clientes, proveedores, cuentas por pagar/cobrar, facturas
- Seguridad con Row Level Security según rol
- Autenticación integrada

---

## 📱 Diseño
- Diseño responsive (funciona en computadora y móvil)
- Sidebar de navegación con accesos a cada módulo
- Paleta rosada para Yanil Shop con diseño limpio y profesional
