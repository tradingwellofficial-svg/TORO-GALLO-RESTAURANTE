#!/usr/bin/env python3
"""
Presentación para EL DUEÑO DEL NEGOCIO - Sistema Toro Gallo Restaurante
Enfoque: Administración, inventario, delivery, métricas y control operativo
Formato: 16:9, diseño ejecutivo y profesional
"""

from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

# ============================================================
# PALETA CORPORATIVA TORO GALLO
# ============================================================
C_AMBER   = RGBColor(0xF0, 0xB5, 0x4D)
C_DANGER  = RGBColor(0xFF, 0x6F, 0x61)
C_GREEN   = RGBColor(0x2E, 0xB6, 0x7D)
C_CREAM   = RGBColor(0xF8, 0xEC, 0xDB)
C_MUTED   = RGBColor(0xB9, 0xA3, 0x8E)
C_DARK    = RGBColor(0x12, 0x0D, 0x09)
C_DARK2   = RGBColor(0x1C, 0x14, 0x0C)
C_LINE    = RGBColor(0x2A, 0x22, 0x18)
C_WHITE   = RGBColor(0xFF, 0xFF, 0xFF)
C_BLACK   = RGBColor(0x0A, 0x07, 0x05)

FONT_DISPLAY = "Bebas Neue"
FONT_BODY    = "Manrope"

SW = Inches(13.333)
SH = Inches(7.5)

prs = Presentation()
prs.slide_width = SW
prs.slide_height = SH
BLANK = prs.slide_layouts[6]


def add_slide():
    return prs.slides.add_slide(BLANK)


def rect(slide, x, y, w, h, fill=None, line=None, line_w=None, round_=False, radius=0.08):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if round_ else MSO_SHAPE.RECTANGLE
    sp = slide.shapes.add_shape(shape_type, x, y, w, h)
    if round_:
        try:
            sp.adjustments[0] = radius
        except Exception:
            pass
    if fill is None:
        sp.fill.background()
    else:
        sp.fill.solid()
        sp.fill.fore_color.rgb = fill
    if line is None:
        sp.line.fill.background()
    else:
        sp.line.color.rgb = line
        sp.line.width = line_w or Pt(1)
    sp.shadow.inherit = False
    return sp


def text(slide, x, y, w, h, runs, size=16, color=C_WHITE, bold=False, align=PP_ALIGN.LEFT,
         font=FONT_BODY, anchor=MSO_ANCHOR.TOP, line_spacing=1.0, space_after=0):
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    if isinstance(runs, str):
        runs = [(runs, {})]
    first = True
    for content, overrides in runs:
        p = tf.paragraphs[0] if first else tf.add_paragraph()
        first = False
        p.alignment = overrides.get('align', align)
        p.line_spacing = overrides.get('line_spacing', line_spacing)
        p.space_after = Pt(overrides.get('space_after', space_after))
        p.space_before = Pt(overrides.get('space_before', 0))
        if isinstance(content, str):
            content = [(content, {})]
        for seg, so in content:
            r = p.add_run()
            r.text = seg
            r.font.size = Pt(so.get('size', overrides.get('size', size)))
            r.font.bold = so.get('bold', overrides.get('bold', bold))
            r.font.italic = so.get('italic', overrides.get('italic', False))
            r.font.name = so.get('font', overrides.get('font', font))
            r.font.color.rgb = so.get('color', overrides.get('color', color))
    return tb


def chip(slide, x, y, w, h, label, fill=C_AMBER, txt=C_BLACK, size=11, bold=True):
    c = rect(slide, x, y, w, h, fill=fill, round_=True, radius=0.5)
    text(slide, x, y, w, h, label, size=size, color=txt, bold=bold,
         align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, font=FONT_BODY)
    return c


def bullet_block(slide, x, y, w, h, items, size=13, color=C_CREAM, marker="▸", marker_color=C_AMBER,
                 line_spacing=1.2, space_after=10, font=FONT_BODY):
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = 0; tf.margin_right = 0; tf.margin_top = 0; tf.margin_bottom = 0
    first = True
    for item in items:
        if isinstance(item, str):
            item = (item, {})
        content, overrides = item
        p = tf.paragraphs[0] if first else tf.add_paragraph()
        first = False
        p.line_spacing = overrides.get('line_spacing', line_spacing)
        p.space_after = Pt(overrides.get('space_after', space_after))
        rm = p.add_run(); rm.text = marker + "  "
        rm.font.size = Pt(overrides.get('size', size)); rm.font.bold = True
        rm.font.color.rgb = overrides.get('marker_color', marker_color); rm.font.name = font
        if isinstance(content, str):
            content = [(content, {})]
        for seg, so in content:
            r = p.add_run(); r.text = seg
            r.font.size = Pt(so.get('size', overrides.get('size', size)))
            r.font.bold = so.get('bold', overrides.get('bold', False))
            r.font.italic = so.get('italic', False)
            r.font.color.rgb = so.get('color', overrides.get('color', color))
            r.font.name = so.get('font', overrides.get('font', font))
    return tb


def add_footer(slide, page_num, total=10):
    rect(slide, 0, SH - Inches(0.34), SW, Inches(0.34), fill=C_DARK)
    text(slide, Inches(0.5), SH - Inches(0.34), Inches(9), Inches(0.34),
         "TORO GALLO · Sistema para el Dueño del Negocio · v1.1.3 · Yaritagua", size=9, color=C_MUTED,
         align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.MIDDLE, font=FONT_BODY)
    text(slide, SW - Inches(1.4), SH - Inches(0.34), Inches(0.9), Inches(0.34),
         f"{page_num} / {total}", size=9, color=C_MUTED, align=PP_ALIGN.RIGHT, anchor=MSO_ANCHOR.MIDDLE, font=FONT_BODY)


def header(slide, kicker, title, subtitle=None):
    rect(slide, 0, 0, SW, Inches(1.15), fill=C_DARK)
    rect(slide, 0, Inches(1.15), SW, Inches(0.05), fill=C_AMBER)
    text(slide, Inches(0.55), Inches(0.22), SW - Inches(1), Inches(0.3),
         kicker.upper(), size=11, color=C_AMBER, bold=True, font=FONT_DISPLAY)
    text(slide, Inches(0.55), Inches(0.5), SW - Inches(1), Inches(0.6),
         title, size=28, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    if subtitle:
        text(slide, Inches(0.55), Inches(1.02), SW - Inches(1), Inches(0.3),
             subtitle, size=12, color=C_MUTED, font=FONT_BODY)


def metric_card(slide, x, y, w, h, label, value, col=C_AMBER, sub=None):
    rect(slide, x, y, w, h, fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.08)
    rect(slide, x, y, Inches(0.07), h, fill=col)
    text(slide, x + Inches(0.25), y + Inches(0.18), w - Inches(0.5), Inches(0.35),
         label, size=11, color=C_MUTED, bold=True, font=FONT_DISPLAY)
    text(slide, x + Inches(0.25), y + Inches(0.55), w - Inches(0.5), Inches(0.5),
         value, size=22, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    if sub:
        text(slide, x + Inches(0.25), y + h - Inches(0.45), w - Inches(0.5), Inches(0.35),
             sub, size=9.5, color=C_MUTED, font=FONT_BODY)


# ============================================================
# SLIDE 1: PORTADA PARA DUEÑO
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
for cx, cy, r in [(Inches(10.5), Inches(-1.2), Inches(4.2)), (Inches(-1.2), Inches(6.2), Inches(4))]:
    c = s.shapes.add_shape(MSO_SHAPE.OVAL, cx, cy, r, r)
    c.fill.solid(); c.fill.fore_color.rgb = C_DARK2
    c.line.fill.background(); c.shadow.inherit = False
rect(s, 0, Inches(2.55), SW, Inches(0.05), fill=C_AMBER)

logo = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(0.9), Inches(0.7), Inches(1.8), Inches(1.8))
logo.fill.solid(); logo.fill.fore_color.rgb = C_AMBER
logo.line.color.rgb = C_DARK; logo.line.width = Pt(3)
logo.shadow.inherit = False
text(s, Inches(0.9), Inches(0.7), Inches(1.8), Inches(1.8), "TG",
     size=52, color=C_DARK, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, font=FONT_DISPLAY)

text(s, Inches(3.0), Inches(0.85), Inches(8), Inches(0.5),
     "TORO GALLO", size=40, color=C_WHITE, bold=True, font=FONT_DISPLAY)
text(s, Inches(3.0), Inches(1.35), Inches(9), Inches(0.35),
     "Sistema de Gestión para el Dueño del Negocio", size=14, color=C_MUTED, font=FONT_BODY)

text(s, Inches(0.9), Inches(3.2), Inches(11.5), Inches(1.5),
     [("Control total de tu ", {}),
      ("restaurante en un solo lugar", {'bold': True, 'color': C_AMBER})],
     size=42, color=C_WHITE, font=FONT_DISPLAY, line_spacing=1.05)

text(s, Inches(0.9), Inches(4.7), Inches(11.5), Inches(0.8),
     "Administra pedidos, inventario, repartidores, caja y métricas desde un panel web profesional. "
     "Toma decisiones informadas con datos reales de tu operación.",
     size=15, color=C_CREAM, font=FONT_BODY, line_spacing=1.25)

# 4 métricas clave para dueño
mcards = [
    ("Pedidos hoy", "$0.00", "Ventas del día en curso"),
    ("Inventario", "39 insumos", "Con stock y valor total actualizado"),
    ("Repartidores", "0 activos", "Disponibles para delivery"),
    ("Clientes", "0 registrados", "Con historial y puntos de fidelidad"),
]
mw = Inches(3.0)
gap = Inches(0.15)
start_x = Inches(0.9)
for i, (lbl, val, sub) in enumerate(mcards):
    mx = start_x + i * (mw + gap)
    metric_card(s, mx, Inches(5.8), mw, Inches(1.15), lbl, val, sub=sub)

add_footer(s, 1)

# ============================================================
# SLIDE 2: PANEL ADMINISTRATIVO - VISIÓN GENERAL
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Centro de control", "Panel administrativo (admin/)", "Gestión completa del negocio")

# 4 módulos principales
modules = [
    ("📋", "Pedidos", "Recepción, estados, filtrado y comandas", C_AMBER),
    ("📦", "Inventario", "Insumos, stock, caducidad y movimientos", C_GREEN),
    ("🛵", "Repartidores", "Fichas, disponibilidad y asignación", C_DANGER),
    ("👥", "Usuarios", "Roles, permisos y control de acceso", C_MUTED),
]
cw = Inches(3.0)
ch = Inches(2.15)
gap_x = Inches(0.15)
gap_y = Inches(0.2)
start_x = Inches(0.55)
start_y = Inches(1.75)

for i, (ico, name, desc, col) in enumerate(modules):
    row = i // 2; col_i = i % 2
    cx = start_x + col_i * (cw + gap_x)
    cy = start_y + row * (ch + gap_y)
    rect(s, cx, cy, cw, ch, fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.08)
    rect(s, cx, cy, Inches(0.07), ch, fill=col)
    circ = s.shapes.add_shape(MSO_SHAPE.OVAL, cx + Inches(0.22), cy + Inches(0.22), Inches(0.42), Inches(0.42))
    circ.fill.solid(); circ.fill.fore_color.rgb = col
    circ.line.fill.background(); circ.shadow.inherit = False
    text(s, cx + Inches(0.22), cy + Inches(0.22), Inches(0.42), Inches(0.42), ico,
         size=16, color=C_DARK, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, font=FONT_DISPLAY)
    text(s, cx + Inches(0.78), cy + Inches(0.22), cw - Inches(1), Inches(0.4), name, size=15, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    text(s, cx + Inches(0.22), cy + Inches(0.72), cw - Inches(0.44), Inches(1.35), desc, size=11, color=C_CREAM, font=FONT_BODY, line_spacing=1.15)

# Estados de pedido
rect(s, Inches(0.55), Inches(6.3), Inches(12.25), Inches(0.8), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.12)
text(s, Inches(0.85), Inches(6.4), Inches(3), Inches(0.3),
     "ESTADOS DE PEDIDO", size=11, color=C_AMBER, bold=True, font=FONT_DISPLAY)
states = ["Recibido", "Confirmado", "Preparando", "Listo", "En camino", "Entregado", "Cancelado"]
cols = [C_MUTED, C_GREEN, C_AMBER, C_MUTED, C_DANGER, C_GREEN, C_DANGER]
sx = Inches(3.6)
for i, (st, col) in enumerate(zip(states, cols)):
    chip(s, sx + i * Inches(1.35), Inches(6.42), Inches(1.25), Inches(0.4), st, fill=col, txt=C_DARK, size=10)

add_footer(s, 2)

# ============================================================
# SLIDE 3: GESTIÓN DE PEDIDOS
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Operación diaria", "Gestión de pedidos en tiempo real", "Desde que llega hasta que se entrega")

# Izquierda: tabla de pedidos (simulada)
rect(s, Inches(0.55), Inches(1.75), Inches(6.05), Inches(4.9), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.05)
text(s, Inches(0.85), Inches(1.95), Inches(5.5), Inches(0.4),
     "ÓRDENES RECIENTES", size=15, color=C_AMBER, bold=True, font=FONT_DISPLAY)

orders = [
    ("TG-261210-9256", "Delivery", "Entregado", C_GREEN),
    ("TG-261209-9994", "Delivery", "Confirmado", C_AMBER),
    ("TG-261208-1122", "Retiro", "Listo", C_MUTED),
    ("TG-261207-3344", "Local", "En camino", C_DANGER),
]
oy = Inches(2.5)
for code, mode, status, col in orders:
    rect(s, Inches(0.85), oy, Inches(5.45), Inches(0.72), fill=C_DARK, line=C_LINE, line_w=Pt(0.5), round_=True, radius=0.1)
    text(s, Inches(1.0), oy + Inches(0.08), Inches(2.0), Inches(0.3), code, size=11, color=C_WHITE, bold=True, font=FONT_BODY)
    text(s, Inches(3.1), oy + Inches(0.08), Inches(1.4), Inches(0.3), mode, size=10, color=C_MUTED, font=FONT_BODY)
    chip(s, Inches(4.6), oy + Inches(0.18), Inches(1.6), Inches(0.4), status, fill=col, txt=C_DARK, size=9)
    oy += Inches(0.82)

# Derecha: acciones del dueño
rect(s, Inches(6.9), Inches(1.75), Inches(5.9), Inches(4.9), fill=C_DARK2, line=C_GREEN, line_w=Pt(1.2), round_=True, radius=0.05)
text(s, Inches(7.2), Inches(1.95), Inches(5.3), Inches(0.4),
     "ACCIONES DISPONIBLES", size=15, color=C_GREEN, bold=True, font=FONT_DISPLAY)
bullet_block(s, Inches(7.2), Inches(2.5), Inches(5.3), Inches(4.0), [
    ("Cambiar estado de cualquier pedido en un clic", {'size': 12.5}),
    ("Ver detalle completo con productos y notas", {'size': 12.5}),
    ("Reenviar comanda por WhatsApp al cliente", {'size': 12.5}),
    ("Verificar y aprobar comprobantes de pago", {'size': 12.5}),
    ("Asignar repartidor a pedidos de delivery", {'size': 12.5}),
    ("Filtrar por fecha, estado, método de pago", {'size': 12.5}),
], size=12.5, color=C_CREAM, marker="✦", marker_color=C_GREEN, space_after=12)

add_footer(s, 3)

# ============================================================
# SLIDE 4: INVENTARIO
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Control de insumos", "Gestión de inventario", "Stock, valor total y trazabilidad")

# Izquierda: características
rect(s, Inches(0.55), Inches(1.75), Inches(6.05), Inches(4.9), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.05)
text(s, Inches(0.85), Inches(1.95), Inches(5.5), Inches(0.4),
     "QUÉ PUEDES CONTROLAR", size=15, color=C_AMBER, bold=True, font=FONT_DISPLAY)
bullet_block(s, Inches(0.85), Inches(2.5), Inches(5.5), Inches(4.0), [
    ("39 insumos registrados con unidades exactas (kg, g, L, ml, und)", {'size': 12.5}),
    ("Costo unitario y valor total por insumo e inventario general", {'size': 12.5}),
    ("Fecha de caducidad con alertas de vencido y por vencer", {'size': 12.5}),
    ("Movimientos de entrada, salida y ajuste con trazabilidad", {'size': 12.5}),
    ("Descuento automático de stock al confirmar pedidos", {'size': 12.5}),
    ("Recetas de inventario: insumos consumidos por producto", {'size': 12.5}),
], size=12.5, color=C_CREAM, marker="▸", marker_color=C_AMBER, space_after=10)

# Derecha: métricas de inventario
rect(s, Inches(6.9), Inches(1.75), Inches(5.9), Inches(4.9), fill=C_DARK2, line=C_GREEN, line_w=Pt(1.2), round_=True, radius=0.05)
text(s, Inches(7.2), Inches(1.95), Inches(5.3), Inches(0.4),
     "MÉTRICAS CLAVE", size=15, color=C_GREEN, bold=True, font=FONT_DISPLAY)

inv_metrics = [
    ("Valor total inventario", "$0.00", "Suma de stock × costo unitario"),
    "Stock bajo",
    "Alertas de caducidad",
    "Movimientos hoy",
]
my = Inches(2.55)
metric_card(s, Inches(7.15), my, Inches(5.4), Inches(0.85), "Valor total inventario", "$0.00", sub="Suma de stock × costo unitario")
metric_card(s, Inches(7.15), my + Inches(1.0), Inches(5.4), Inches(0.85), "Stock bajo", "0", col=C_DANGER, sub="Ítems por debajo del mínimo")
metric_card(s, Inches(7.15), my + Inches(2.0), Inches(5.4), Inches(0.85), "Alertas caducidad", "0", col=C_AMBER, sub="Por vencer en los próximos días")
metric_card(s, Inches(7.15), my + Inches(3.0), Inches(5.4), Inches(0.85), "Movimientos hoy", "0", sub="Entradas, salidas y ajustes")

add_footer(s, 4)

# ============================================================
# SLIDE 5: DELIVERY Y REPARTIDORES
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Logística", "Delivery y repartidores", "Asignación, seguimiento y zonas de cobertura")

# Izquierda: zonas de delivery
rect(s, Inches(0.55), Inches(1.75), Inches(6.05), Inches(4.9), fill=C_DARK2, line=C_AMBER, line_w=Pt(1), round_=True, radius=0.05)
text(s, Inches(0.85), Inches(1.95), Inches(5.5), Inches(0.4),
     "ZONAS DE COBERTURA", size=15, color=C_AMBER, bold=True, font=FONT_DISPLAY)
zones = [
    ("Yaritagua · Centro", "$2.00", "25–40 min", C_GREEN),
    ("Cimarrón Andresote", "$2.50", "30–45 min", C_GREEN),
    ("La Villa / El Cardonal", "$3.00", "35–50 min", C_MUTED),
    ("San Andrés / El Rodeo", "$3.00", "35–50 min", C_MUTED),
    ("Guama", "$4.00", "45–60 min", C_DANGER),
    ("Chivacoa / Urachiche", "$7.00", "60–90 min", C_DANGER),
    ("Otra zona", "Coordinar", "WhatsApp", C_MUTED),
]
zy = Inches(2.5)
for i, (name, fee, eta, col) in enumerate(zones):
    cy = zy + i * Inches(0.62)
    rect(s, Inches(0.85), cy, Inches(0.12), Inches(0.12), fill=col, round_=True, radius=0.5)
    text(s, Inches(1.05), cy - Inches(0.06), Inches(2.8), Inches(0.3), name, size=12, color=C_WHITE, bold=True, font=FONT_BODY)
    text(s, Inches(3.9), cy - Inches(0.06), Inches(1.2), Inches(0.3), fee, size=11, color=col, bold=True, font=FONT_DISPLAY)
    text(s, Inches(5.2), cy - Inches(0.06), Inches(1.4), Inches(0.3), eta, size=10, color=C_MUTED, font=FONT_BODY)

# Derecha: repartidores
rect(s, Inches(6.9), Inches(1.75), Inches(5.9), Inches(4.9), fill=C_DARK2, line=C_GREEN, line_w=Pt(1.2), round_=True, radius=0.05)
text(s, Inches(7.2), Inches(1.95), Inches(5.3), Inches(0.4),
     "REPARTIDORES", size=15, color=C_GREEN, bold=True, font=FONT_DISPLAY)

drivers = [
    ("Repartidor Prueba", "Moto · TST123", "Disponible", C_GREEN),
    ("Sin asignar", "—", "Pendiente", C_MUTED),
]
dy = Inches(2.55)
for i, (name, vehicle, status, col) in enumerate(drivers):
    cy = dy + i * Inches(1.15)
    rect(s, Inches(7.15), cy, Inches(5.4), Inches(0.95), fill=C_DARK, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.12)
    text(s, Inches(7.35), cy + Inches(0.1), Inches(3.0), Inches(0.35), name, size=13, color=C_WHITE, bold=True, font=FONT_BODY)
    text(s, Inches(7.35), cy + Inches(0.45), Inches(2.4), Inches(0.3), vehicle, size=10.5, color=C_MUTED, font=FONT_BODY)
    chip(s, Inches(10.75), cy + Inches(0.3), Inches(1.6), Inches(0.35), status, fill=col, txt=C_DARK, size=9)

add_footer(s, 5)

# ============================================================
# SLIDE 6: SEGURIDAD Y ROLES
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Acceso y permisos", "Seguridad y roles de usuario", "Quién puede hacer qué en el sistema")

roles = [
    ("Administrador", "Acceso total a todo el sistema", C_AMBER),
    ("Encargado", "Pedidos, menú, inventario, clientes y ajustes (sin usuarios)", C_GREEN),
    ("Cajero", "Atiende pedidos, verifica pagos, consulta menú e inventario", C_MUTED),
    ("Repartidor", "Solo sus pedidos asignados y etapas de entrega", C_DANGER),
]
cw = Inches(3.0)
ch = Inches(1.75)
gap = Inches(0.15)
start_x = Inches(0.55)
start_y = Inches(1.75)

for i, (role, desc, col) in enumerate(roles):
    row = i // 2; col_i = i % 2
    cx = start_x + col_i * (cw + gap)
    cy = start_y + row * (ch + gap)
    rect(s, cx, cy, cw, ch, fill=C_DARK2, line=col, line_w=Pt(1.2), round_=True, radius=0.08)
    rect(s, cx, cy, Inches(0.07), ch, fill=col)
    text(s, cx + Inches(0.25), cy + Inches(0.18), cw - Inches(0.5), Inches(0.4), role, size=15, color=col, bold=True, font=FONT_DISPLAY)
    text(s, cx + Inches(0.25), cy + Inches(0.68), cw - Inches(0.5), Inches(1.0), desc, size=11, color=C_CREAM, font=FONT_BODY, line_spacing=1.15)

# Seguridad técnica
rect(s, Inches(0.55), Inches(5.7), Inches(12.25), Inches(1.2), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.1)
text(s, Inches(0.85), Inches(5.8), Inches(6), Inches(0.3),
     "SEGURIDAD TÉCNICA", size=13, color=C_AMBER, bold=True, font=FONT_DISPLAY)
bullet_block(s, Inches(0.85), Inches(6.15), Inches(11.7), Inches(0.8), [
    ("Sesiones PHP · CSRF en POST · Contraseñas hash · Roles y permisos por módulo", {'size': 11.5}),
], size=11.5, color=C_CREAM, marker="🔒", marker_color=C_AMBER, space_after=2)

add_footer(s, 6)

# ============================================================
# SLIDE 7: ARQUITECTURA TÉCNICA
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Infraestructura", "Arquitectura tecnológica", "Stack real del proyecto")

layers = [
    ("CLIENTE", "HTML5 · CSS3 · JavaScript vanilla · Leaflet (mapa local) · PWA", C_AMBER),
    ("API", "PHP 8 · Front controller JSON · Endpoints públicos, admin y repartidores", C_GREEN),
    ("BASE DE DATOS", "MySQL / MariaDB · 20+ tablas · Transacciones · Integridad referencial", C_DANGER),
    ("SEGURIDAD", "Sesiones PHP · CSRF token · Contraseñas hash · Roles y permisos", C_MUTED),
]
cw = Inches(3.0)
ch = Inches(1.5)
gap = Inches(0.15)
start_x = Inches(0.55)
start_y = Inches(1.75)

for i, (name, desc, col) in enumerate(layers):
    row = i // 2; col_i = i % 2
    cx = start_x + col_i * (cw + gap)
    cy = start_y + row * (ch + gap)
    rect(s, cx, cy, cw, ch, fill=C_DARK2, line=col, line_w=Pt(1), round_=True, radius=0.08)
    rect(s, cx, cy, Inches(0.07), ch, fill=col)
    text(s, cx + Inches(0.25), cy + Inches(0.18), cw - Inches(0.5), Inches(0.35), name, size=14, color=col, bold=True, font=FONT_DISPLAY)
    text(s, cx + Inches(0.25), cy + Inches(0.6), cw - Inches(0.5), Inches(0.8), desc, size=10.5, color=C_CREAM, font=FONT_BODY, line_spacing=1.1)

# Versión y entorno
rect(s, Inches(0.55), Inches(4.95), Inches(12.25), Inches(1.85), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.08)
text(s, Inches(0.85), Inches(5.1), Inches(6), Inches(0.3),
     "ESPECIFICACIONES", size=13, color=C_AMBER, bold=True, font=FONT_DISPLAY)
specs = [
    ("Versión", "1.1.3"),
    ("Entorno", "XAMPP · Apache + MySQL · PHP 8"),
    ("Sesión", "PHP nativa + CSRF en POST"),
    ("Pagos", "Pago Móvil, Zelle, Efectivo USD, Punto, C2P, Pago mixto"),
    ("Caché", "Service worker + caché Nominatim (30 días)"),
]
sx = Inches(0.85)
sy = Inches(5.5)
for i, (k, v) in enumerate(specs):
    col_i = i // 3; row_i = i % 3
    cx = sx + col_i * Inches(3.05)
    cy = sy + row_i * Inches(0.42)
    text(s, cx, cy, Inches(1.5), Inches(0.35), k + ":", size=11, color=C_MUTED, bold=True, font=FONT_BODY)
    text(s, cx + Inches(1.55), cy, Inches(3.0), Inches(0.35), v, size=11, color=C_WHITE, font=FONT_BODY)

add_footer(s, 7)

# ============================================================
# SLIDE 8: BENEFICIOS PARA EL DUEÑO
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Valor de negocio", "Beneficios para el dueño", "¿Qué gana tu restaurante con este sistema?")

benefits = [
    ("Cero errores de comandas", "Pedidos digitales con detalles completos, variantes y notas de cocina.", C_GREEN),
    ("Control total de caja", "Todas las formas de pago registradas y conciliables en el panel admin.", C_AMBER),
    ("Inventario siempre al día", "Stock descontado automáticamente y alertas de caducidad.", C_GREEN),
    ("Más conversión de pedidos", "Catálogo atractivo, pago mixto y checkout rápido desde cualquier dispositivo.", C_AMBER),
    ("Delivery rentable", "Zonas con tarifa automática, reparto asignado y etapas con sello de hora.", C_GREEN),
    ("Fidelidad y reputación", "Puntos por pedido, reseñas de productos y enlace de valoración en Google.", C_AMBER),
]
cw = Inches(6.05)
ch = Inches(1.5)
gap_y = Inches(0.18)
start_x = Inches(0.55)
start_y = Inches(1.75)

for i, (title, desc, col) in enumerate(benefits):
    cy = start_y + i * (ch + gap_y)
    rect(s, start_x, cy, cw, ch, fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.08)
    rect(s, start_x, cy, Inches(0.08), ch, fill=col)
    circ = s.shapes.add_shape(MSO_SHAPE.OVAL, start_x + Inches(0.22), cy + Inches(0.22), Inches(0.42), Inches(0.42))
    circ.fill.solid(); circ.fill.fore_color.rgb = col
    circ.line.fill.background(); circ.shadow.inherit = False
    text(s, start_x + Inches(0.22), cy + Inches(0.22), Inches(0.42), Inches(0.42), "✦",
         size=14, color=C_DARK, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, font=FONT_DISPLAY)
    text(s, start_x + Inches(0.8), cy + Inches(0.15), cw - Inches(1), Inches(0.4), title, size=15, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    text(s, start_x + Inches(0.22), cy + Inches(0.62), cw - Inches(0.44), Inches(0.8), desc, size=11.5, color=C_CREAM, font=FONT_BODY, line_spacing=1.1)

add_footer(s, 8)

# ============================================================
# SLIDE 9: CIERRE PARA DUEÑO
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
rect(s, 0, 0, SW, Inches(4.2), fill=C_DARK2)
rect(s, 0, Inches(4.2), SW, Inches(0.05), fill=C_AMBER)

text(s, Inches(0.9), Inches(1.0), Inches(11.5), Inches(0.4),
     "RESUMEN EJECUTIVO PARA EL DUEÑO", size=13, color=C_AMBER, bold=True, font=FONT_DISPLAY)
text(s, Inches(0.9), Inches(1.45), Inches(11.5), Inches(1.0),
     "TORO GALLO", size=44, color=C_WHITE, bold=True, font=FONT_DISPLAY)
text(s, Inches(0.9), Inches(2.55), Inches(11.5), Inches(1.2),
     "Un sistema completo que digitaliza tu operación: pedidos, inventario, delivery y métricas, todo en un panel web profesional.",
     size=17, color=C_CREAM, font=FONT_BODY, line_spacing=1.25)

# CTA
rect(s, Inches(0.9), Inches(4.55), Inches(11.5), Inches(1.75), fill=C_AMBER, round_=True, radius=0.06)
text(s, Inches(1.2), Inches(4.75), Inches(11), Inches(0.4),
     "PRÓXIMO PASO: ACCEDER AL PANEL ADMINISTRATIVO", size=14, color=C_DARK, bold=True, font=FONT_DISPLAY)
text(s, Inches(1.2), Inches(5.25), Inches(11), Inches(0.5),
     "Ingresa como administrador y revisa pedidos, inventario y repartidores en tiempo real.",
     size=13, color=C_DARK, font=FONT_BODY)

text(s, Inches(1.2), Inches(5.9), Inches(6), Inches(0.3),
     "👤 Usuario:", size=11, color=C_DARK, bold=True, font=FONT_BODY)
text(s, Inches(1.2), Inches(6.2), Inches(6), Inches(0.3),
     "admin@torogallo.com", size=11, color=C_DARK, font=FONT_BODY)
text(s, Inches(1.2), Inches(6.5), Inches(6), Inches(0.3),
     "🔑 Contraseña:", size=11, color=C_DARK, bold=True, font=FONT_BODY)
text(s, Inches(1.2), Inches(6.8), Inches(6), Inches(0.3),
     "ToroGallo1979!", size=11, color=C_DARK, font=FONT_BODY)
text(s, Inches(6.5), Inches(5.9), Inches(6), Inches(0.3),
     "🌐 URL admin:", size=11, color=C_DARK, bold=True, font=FONT_BODY)
text(s, Inches(6.5), Inches(6.2), Inches(6), Inches(0.3),
     "http://localhost/TORO%20GALLO%20RESTAURANTE/admin/", size=11, color=C_DARK, font=FONT_BODY)

add_footer(s, 10)

# ============================================================
# GUARDAR .PPTX
# ============================================================
pptx_path = "C:/xampp/htdocs/TORO GALLO RESTAURANTE/generador_presentacion/Presentacion_Toro_Gallo_Dueno.pptx"
prs.save(pptx_path)
print(f"✓ PPTX Dueño guardado: {pptx_path}")
print(f"  Diapositivas: {len(prs.slides._sldIdLst)}")