#!/usr/bin/env python3
"""
Presentación para CLIENTES - Página Web Toro Gallo Restaurante
Enfoque: ¿Cómo funciona todo para el cliente?
Formato: 16:9, diseño elegante y mobile-friendly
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


def bullet_block(slide, x, y, w, h, items, size=13, color=C_CREAM, marker="✦", marker_color=C_AMBER,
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


def add_footer(slide, page_num, total=8):
    rect(slide, 0, SH - Inches(0.34), SW, Inches(0.34), fill=C_DARK)
    text(slide, Inches(0.5), SH - Inches(0.34), Inches(9), Inches(0.34),
         "TORO GALLO · Página Web para Clientes · Desde 1979 · Yaritagua", size=9, color=C_MUTED,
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


# ============================================================
# SLIDE 1: PORTADA PARA CLIENTES
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
for cx, cy, r in [(Inches(10.5), Inches(-1.2), Inches(4.2)), (Inches(-1.2), Inches(6.2), Inches(4))]:
    c = s.shapes.add_shape(MSO_SHAPE.OVAL, cx, cy, r, r)
    c.fill.solid(); c.fill.fore_color.rgb = C_DARK2
    c.line.fill.background(); c.shadow.inherit = False
rect(s, 0, Inches(2.55), SW, Inches(0.05), fill=C_AMBER)

# Logo
logo = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(0.9), Inches(0.7), Inches(1.8), Inches(1.8))
logo.fill.solid(); logo.fill.fore_color.rgb = C_AMBER
logo.line.color.rgb = C_DARK; logo.line.width = Pt(3)
logo.shadow.inherit = False
text(s, Inches(0.9), Inches(0.7), Inches(1.8), Inches(1.8), "TG",
     size=52, color=C_DARK, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, font=FONT_DISPLAY)

text(s, Inches(3.0), Inches(0.85), Inches(8), Inches(0.5),
     "TORO GALLO", size=40, color=C_WHITE, bold=True, font=FONT_DISPLAY)
text(s, Inches(3.0), Inches(1.35), Inches(9), Inches(0.35),
     "Desde 1979 · Yaritagua, Yaracuy, Venezuela", size=14, color=C_MUTED, font=FONT_BODY)

text(s, Inches(0.9), Inches(3.2), Inches(11.5), Inches(1.5),
     [("Tu restaurante, a un ", {}),
      ("clic de distancia", {'bold': True, 'color': C_AMBER})],
     size=42, color=C_WHITE, font=FONT_DISPLAY, line_spacing=1.05)

text(s, Inches(0.9), Inches(4.7), Inches(11.5), Inches(0.8),
     "Pide tus desayunos, parrillas y pizzas favoritas desde tu celular o computadora. "
     "Delivery a domicilio, retiro express o consumo en el local. ¡Tú eliges cómo recibir el sabor!",
     size=15, color=C_CREAM, font=FONT_BODY, line_spacing=1.25)

# 3 tarjetas de beneficio
benefits = [
    ("🍽️", "Pide fácil", "Menú completo con precios en USD y Bs"),
    ("🚚", "Delivery rápido", "Zonas de cobertura y tarifa calculada al instante"),
    ("💳", "Paga como quieras", "Pago Móvil, Zelle, efectivo, punto de venta y C2P"),
]
mw = Inches(3.65)
gap = Inches(0.15)
start_x = Inches(0.9)
for i, (ico, t, d) in enumerate(benefits):
    mx = start_x + i * (mw + gap)
    rect(s, mx, Inches(5.75), mw, Inches(1.15), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.12)
    text(s, mx + Inches(0.2), Inches(5.85), Inches(0.5), Inches(0.5), ico, size=24, align=PP_ALIGN.CENTER, font=FONT_DISPLAY)
    text(s, mx + Inches(0.75), Inches(5.88), mw - Inches(0.9), Inches(0.35), t, size=15, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    text(s, mx + Inches(0.75), Inches(6.28), mw - Inches(0.9), Inches(0.55), d, size=10, color=C_MUTED, font=FONT_BODY, line_spacing=1.1)

add_footer(s, 1)

# ============================================================
# SLIDE 2: PASO 1 - ELIGE TU MODALIDAD
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Paso 1", "Elige cómo quieres tu pedido", "Tres formas de disfrutar TORO GALLO")

modes = [
    ("🛵", "Delivery", "A tu puerta", "Yaritagua y zonas cercanas. Tarifa según tu sector.", C_AMBER),
    ("🛍️", "Retiro Express", "Vía de servicio", "Pide, llega a la vía de servicio y sigue tu camino.", C_GREEN),
    ("🍽️", "En el local", "Desde tu mesa", "Pide desde tu mesa y disfruta la tradición del restaurante.", C_DANGER),
]
cw = Inches(3.95)
gap = Inches(0.18)
start_x = Inches(0.55)
y = Inches(1.75)
ch = Inches(2.6)

for i, (ico, name, sub, desc, col) in enumerate(modes):
    cx = start_x + i * (cw + gap)
    rect(s, cx, y, cw, ch, fill=C_DARK2, line=col, line_w=Pt(1.5), round_=True, radius=0.08)
    rect(s, cx, y, cw, Inches(0.7), fill=col, round_=True, radius=0.08)
    text(s, cx + Inches(0.2), y + Inches(0.12), cw - Inches(0.4), Inches(0.5),
         f"{ico}  {name}", size=18, color=C_DARK, bold=True, font=FONT_DISPLAY)
    text(s, cx + Inches(0.2), y + Inches(0.58), cw - Inches(0.4), Inches(0.25),
         sub, size=11, color=C_DARK, bold=True, font=FONT_BODY)
    text(s, cx + Inches(0.25), y + Inches(0.95), cw - Inches(0.5), Inches(1.5),
         desc, size=12.5, color=C_CREAM, font=FONT_BODY, line_spacing=1.25)

rect(s, Inches(0.55), Inches(4.75), Inches(12.25), Inches(1.9), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.1)
text(s, Inches(0.85), Inches(4.95), Inches(11.5), Inches(0.4),
     "¿CÓMO FUNCIONA?", size=13, color=C_AMBER, bold=True, font=FONT_DISPLAY)
bullet_block(s, Inches(0.85), Inches(5.4), Inches(11.7), Inches(1.2), [
    ("Selecciona la modalidad que más te convenga.", {'size': 12.5}),
    ("Cada opción tiene su propio flujo de pedido y tiempos estimados.", {'size': 12.5}),
    ("Puedes cambiar de modalidad en cualquier momento antes de confirmar.", {'size': 12.5}),
], size=12.5, color=C_CREAM, marker="▸", marker_color=C_AMBER, space_after=6)

add_footer(s, 2)

# ============================================================
# SLIDE 3: PASO 2 - EL MENÚ Y CARRITO
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Paso 2", "El menú y tu carrito", "Catálogo digital con personalización de platos")

# Izquierda: menú
rect(s, Inches(0.55), Inches(1.75), Inches(6.05), Inches(4.9), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.05)
text(s, Inches(0.85), Inches(1.95), Inches(5.5), Inches(0.4),
     "CATÁLOGO DIGITAL", size=15, color=C_AMBER, bold=True, font=FONT_DISPLAY)
bullet_block(s, Inches(0.85), Inches(2.5), Inches(5.5), Inches(4.0), [
    ("13 categorías y 90+ productos con fotos y emojis", {'size': 12.5}),
    ("Precios en USD y Bs con tasa del día en vivo", {'size': 12.5}),
    ("Variantes, sabores adicionales y notas de cocina", {'size': 12.5}),
    ("Arepas operadas: 1–2 sabores +$1.00 c/u · 3 sabores +$2.50", {'size': 12.5}),
    ("Pizzas especiales con 4 ingredientes incluidos", {'size': 12.5}),
    ("Búsqueda, favoritos y filtros por categoría", {'size': 12.5}),
], size=12.5, color=C_CREAM, marker="✦", marker_color=C_AMBER, space_after=10)

# Derecha: carrito
rect(s, Inches(6.9), Inches(1.75), Inches(5.9), Inches(4.9), fill=C_DARK2, line=C_GREEN, line_w=Pt(1.2), round_=True, radius=0.05)
text(s, Inches(7.2), Inches(1.95), Inches(5.3), Inches(0.4),
     "TU CARRITO", size=15, color=C_GREEN, bold=True, font=FONT_DISPLAY)

# Simulación de carrito
cart_items = [
    ("1x Arepa Mechada", "$3.00"),
    ("1x Papas a la francesa", "$2.50"),
    ("Delivery zona Centro", "$2.00"),
]
cy = Inches(2.55)
for item, price in cart_items:
    rect(s, Inches(7.15), cy, Inches(5.4), Inches(0.62), fill=C_DARK, line=C_LINE, line_w=Pt(0.5), round_=True, radius=0.1)
    text(s, Inches(7.3), cy + Inches(0.08), Inches(3.6), Inches(0.3), item, size=12, color=C_WHITE, bold=True, font=FONT_BODY)
    text(s, Inches(10.0), cy + Inches(0.08), Inches(2.4), Inches(0.3), price, size=12, color=C_AMBER, bold=True, align=PP_ALIGN.RIGHT, font=FONT_DISPLAY)
    cy += Inches(0.72)

rect(s, Inches(7.15), cy + Inches(0.05), Inches(5.4), Inches(0.55), fill=C_AMBER, round_=True, radius=0.15)
text(s, Inches(7.3), cy + Inches(0.05), Inches(4.0), Inches(0.55), "Total", size=13, color=C_DARK, bold=True, font=FONT_DISPLAY)
text(s, Inches(10.0), cy + Inches(0.05), Inches(2.4), Inches(0.55), "$7.50", size=14, color=C_DARK, bold=True, align=PP_ALIGN.RIGHT, font=FONT_DISPLAY)

rect(s, Inches(7.15), cy + Inches(0.7), Inches(5.4), Inches(0.62), fill=C_GREEN, round_=True, radius=0.15)
text(s, Inches(7.3), cy + Inches(0.7), Inches(5.2), Inches(0.62), "Continuar con el pedido →", size=14, color=C_DARK, bold=True, anchor=MSO_ANCHOR.MIDDLE, font=FONT_DISPLAY)

add_footer(s, 3)

# ============================================================
# SLIDE 4: PASO 3 - CHECKOUT CON GPS
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Paso 3", "Checkout con GPS y mapa", "Ubicación, zona y tarifa en tiempo real")

# Dos columnas
rect(s, Inches(0.55), Inches(1.75), Inches(6.05), Inches(4.9), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.05)
text(s, Inches(0.85), Inches(1.95), Inches(5.5), Inches(0.4),
     "TUS DATOS DE ENTREGA", size=15, color=C_AMBER, bold=True, font=FONT_DISPLAY)
bullet_block(s, Inches(0.85), Inches(2.5), Inches(5.5), Inches(4.0), [
    ("Nombre, teléfono, cédula y correo", {'size': 12.5}),
    ("Dirección de entrega y referencia", {'size': 12.5}),
    ("Notas adicionales para la cocina", {'size': 12.5}),
    ("Consulta de puntos de fidelidad por teléfono", {'size': 12.5}),
    ("Términos y condiciones del pedido", {'size': 12.5}),
], size=12.5, color=C_CREAM, marker="▸", marker_color=C_AMBER, space_after=12)

# Mapa/GPS a la derecha
rect(s, Inches(6.9), Inches(1.75), Inches(5.9), Inches(4.9), fill=C_DARK2, line=C_AMBER, line_w=Pt(1.2), round_=True, radius=0.05)
text(s, Inches(7.2), Inches(1.95), Inches(5.3), Inches(0.4),
     "UBICA TU ENTREGA", size=15, color=C_AMBER, bold=True, font=FONT_DISPLAY)

# Mapa simulado
rect(s, Inches(7.15), Inches(2.5), Inches(5.4), Inches(2.4), fill=C_DARK, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.06)
# marcador
mark = s.shapes.add_shape(MSO_SHAPE.DIAMOND, Inches(9.65), Inches(3.15), Inches(0.32), Inches(0.42))
mark.fill.solid(); mark.fill.fore_color.rgb = C_AMBER
mark.line.fill.background(); mark.shadow.inherit = False
text(s, Inches(7.3), Inches(5.05), Inches(2.5), Inches(0.3),
     "Mi ubicación", size=12, color=C_AMBER, bold=True, font=FONT_DISPLAY)
text(s, Inches(9.9), Inches(5.05), Inches(2.5), Inches(0.3),
     "Buscar dirección", size=12, color=C_MUTED, align=PP_ALIGN.RIGHT, font=FONT_DISPLAY)

# Zona y tarifa
chip(s, Inches(7.15), Inches(5.55), Inches(1.9), Inches(0.4), "Zona: Centro", fill=C_GREEN, txt=C_DARK)
chip(s, Inches(9.15), Inches(5.55), Inches(1.9), Inches(0.4), "Tarifa: $2.00", fill=C_AMBER, txt=C_DARK)
chip(s, Inches(11.15), Inches(5.55), Inches(1.4), Inches(0.4), "25–40 min", fill=C_MUTED, txt=C_WHITE)

text(s, Inches(7.2), Inches(6.15), Inches(5.3), Inches(0.4),
     "Compartir GPS · Mover marcador · Dirección autocompletada", size=11, color=C_MUTED, font=FONT_BODY, align=PP_ALIGN.CENTER)

add_footer(s, 4)

# ============================================================
# SLIDE 5: PASO 4 - PAGOS Y CONFIRMACIÓN
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Paso 4", "Pagos y confirmación", "Múltiples métodos y comprobante digital")

# Métodos de pago
payments = [
    ("📱", "Pago Móvil", "Múltiples cuentas seleccionables", C_AMBER),
    ("💵", "Zelle", "Correo y titular configurados", C_GREEN),
    ("💵", "Efectivo USD", "Se coordina al entregar", C_DANGER),
    ("💳", "Punto de venta", "Tarjeta en el local", C_MUTED),
    ("🏦", "C2P", "Transferencia bancaria", C_AMBER),
    ("🔀", "Pago mixto", "Hasta 2 métodos en el checkout", C_GREEN),
]
cw = Inches(3.95)
ch = Inches(1.55)
gap_x = Inches(0.18)
gap_y = Inches(0.18)
start_x = Inches(0.55)
start_y = Inches(1.75)

for i, (ico, name, desc, col) in enumerate(payments):
    row = i // 3; col_i = i % 3
    cx = start_x + col_i * (cw + gap_x)
    cy = start_y + row * (ch + gap_y)
    rect(s, cx, cy, cw, ch, fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.08)
    rect(s, cx, cy, Inches(0.07), ch, fill=col)
    text(s, cx + Inches(0.25), cy + Inches(0.15), Inches(0.5), Inches(0.5), ico, size=20, align=PP_ALIGN.CENTER, font=FONT_DISPLAY)
    text(s, cx + Inches(0.85), cy + Inches(0.15), cw - Inches(1), Inches(0.35), name, size=14, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    text(s, cx + Inches(0.25), cy + Inches(0.58), cw - Inches(0.5), Inches(0.9), desc, size=11, color=C_CREAM, font=FONT_BODY, line_spacing=1.1)

# Comprobante y confirmación
rect(s, Inches(0.55), Inches(5.25), Inches(12.25), Inches(1.6), fill=C_DARK2, line=C_AMBER, line_w=Pt(1), round_=True, radius=0.1)
text(s, Inches(0.85), Inches(5.4), Inches(6), Inches(0.3),
     "COMPROBANTE DIGITAL", size=13, color=C_AMBER, bold=True, font=FONT_DISPLAY)
text(s, Inches(0.85), Inches(5.75), Inches(11.5), Inches(0.35),
     "Carga tu comprobante (JPG, PNG, WEBP o PDF, máx. 5 MB) para pagos digitales. Se guarda automáticamente en el panel del restaurante.",
     size=11.5, color=C_CREAM, font=FONT_BODY)
text(s, Inches(0.85), Inches(6.15), Inches(11.5), Inches(0.6),
     [("Confirmación: ", {'bold': True, 'color': C_AMBER}),
      ("recibirás un código de pedido (ej. TG-261210-9256) y podrás enviarlo por WhatsApp o seguirlo desde la web.", {})],
     size=11.5, color=C_WHITE, font=FONT_BODY)

add_footer(s, 5)

# ============================================================
# SLIDE 6: PASO 5 - SEGUIMIENTO Y FIDELIDAD
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Paso 5", "Seguimiento y fidelidad", "Estado de tu pedido y recompensas")

# Tracker visual
rect(s, Inches(0.55), Inches(1.75), Inches(6.05), Inches(4.9), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.05)
text(s, Inches(0.85), Inches(1.95), Inches(5.5), Inches(0.4),
     "ESTADO DE TU PEDIDO", size=15, color=C_AMBER, bold=True, font=FONT_DISPLAY)

tracker_steps = [
    ("Recibido", "✓", C_GREEN),
    ("Confirmado", "✓", C_GREEN),
    ("Preparando", "⏳", C_AMBER),
    ("Listo", "🍽️", C_MUTED),
    ("En camino", "🛵", C_DANGER),
    ("Entregado", "✅", C_GREEN),
]
ty = Inches(2.5)
for i, (step, icon, col) in enumerate(tracker_steps):
    cy = ty + i * Inches(0.62)
    rect(s, Inches(0.85), cy, Inches(0.14), Inches(0.14), fill=col, round_=True, radius=0.5)
    text(s, Inches(1.1), cy - Inches(0.05), Inches(2.4), Inches(0.3), step, size=12.5, color=C_WHITE, bold=True, font=FONT_BODY)
    text(s, Inches(5.3), cy - Inches(0.05), Inches(1.0), Inches(0.3), icon, size=13, color=col, align=PP_ALIGN.RIGHT, font=FONT_DISPLAY)
    if i < 5:
        ar = s.shapes.add_shape(MSO_SHAPE.DOWN_ARROW, Inches(4.35), cy + Inches(0.16), Inches(0.16), Inches(0.2))
        ar.fill.solid(); ar.fill.fore_color.rgb = C_LINE
        ar.line.fill.background(); ar.shadow.inherit = False

# Fidelidad y reseñas
rect(s, Inches(6.9), Inches(1.75), Inches(5.9), Inches(4.9), fill=C_DARK2, line=C_GREEN, line_w=Pt(1.2), round_=True, radius=0.05)
text(s, Inches(7.2), Inches(1.95), Inches(5.3), Inches(0.4),
     "PUNTOS Y RESEÑAS", size=15, color=C_GREEN, bold=True, font=FONT_DISPLAY)

loyalty = [
    ("⭐", "Puntos por cada pedido", "Acumula y canjea en futuras compras"),
    ("✍️", "Reseña de productos", "Califica cada plato con estrellas y comentario"),
    ("🍽️", "Reseña del pedido", "Valora comida, atención y delivery"),
    ("📱", "Seguimiento por código", "Consulta tu pedido con código + teléfono"),
]
ly = Inches(2.55)
for i, (ico, t, d) in enumerate(loyalty):
    cy = ly + i * Inches(1.05)
    rect(s, Inches(7.15), cy, Inches(5.4), Inches(0.9), fill=C_DARK, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.12)
    text(s, Inches(7.35), cy + Inches(0.15), Inches(0.5), Inches(0.5), ico, size=20, align=PP_ALIGN.CENTER, font=FONT_DISPLAY)
    text(s, Inches(7.95), cy + Inches(0.12), Inches(4.4), Inches(0.35), t, size=13, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    text(s, Inches(7.95), cy + Inches(0.5), Inches(4.4), Inches(0.35), d, size=10.5, color=C_MUTED, font=FONT_BODY)

add_footer(s, 6)

# ============================================================
# SLIDE 7: EXPERIENCIA MÓVIL (PWA)
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Dispositivos", "Experiencia móvil y PWA", "Instala TORO GALLO en tu celular")

# Teléfono simulado
phone_w = Inches(4.2)
phone_h = Inches(7.2)
phone_x = Inches(0.55)
phone_y = Inches(0.2)
rect(s, phone_x, phone_y, phone_w, phone_h, fill=C_DARK2, line=C_LINE, line_w=Pt(1.5), round_=True, radius=0.04)
rect(s, phone_x + Inches(0.15), phone_y + Inches(0.15), phone_w - Inches(0.3), Inches(0.35), fill=C_DARK, round_=True, radius=0.5)

# Pantalla del teléfono
scr_x = phone_x + Inches(0.18)
scr_y = phone_y + Inches(0.62)
scr_w = phone_w - Inches(0.36)
scr_h = phone_h - Inches(0.9)
rect(s, scr_x, scr_y, scr_w, scr_h, fill=C_DARK, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.06)

# Contenido del móvil
text(s, scr_x + Inches(0.2), scr_y + Inches(0.2), scr_w - Inches(0.4), Inches(0.4),
     "TORO GALLO", size=18, color=C_AMBER, bold=True, font=FONT_DISPLAY)
text(s, scr_x + Inches(0.2), scr_y + Inches(0.65), scr_w - Inches(0.4), Inches(0.3),
     "Menú · Pedidos · Cuenta", size=11, color=C_MUTED, font=FONT_BODY)

# Items del menú en móvil
m_items = [
    ("🍽️ Arepa Mechada", "$3.00"),
    ("🍕 Pizza Familiar", "$12.00"),
    ("🥩 Parrilla Mixta", "$15.00"),
]
my = scr_y + Inches(1.2)
for item, price in m_items:
    rect(s, scr_x + Inches(0.2), my, scr_w - Inches(0.4), Inches(0.68), fill=C_DARK2, line=C_LINE, line_w=Pt(0.5), round_=True, radius=0.1)
    text(s, scr_x + Inches(0.35), my + Inches(0.08), scr_w - Inches(1), Inches(0.3), item, size=12, color=C_WHITE, bold=True, font=FONT_BODY)
    text(s, scr_x + scr_w - Inches(0.9), my + Inches(0.08), Inches(0.7), Inches(0.3), price, size=11, color=C_AMBER, bold=True, align=PP_ALIGN.RIGHT, font=FONT_DISPLAY)
    my += Inches(0.78)

# Botón PWA
rect(s, scr_x + Inches(0.2), my + Inches(0.15), scr_w - Inches(0.4), Inches(0.5), fill=C_GREEN, round_=True, radius=0.25)
text(s, scr_x + Inches(0.2), my + Inches(0.15), scr_w - Inches(0.4), Inches(0.5), "Instalar la app", size=12, color=C_DARK, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, font=FONT_DISPLAY)

# Texto explicativo a la derecha
text(s, Inches(5.2), Inches(1.8), Inches(7.6), Inches(0.4),
     "PWA INSTALABLE", size=15, color=C_AMBER, bold=True, font=FONT_DISPLAY)
bullet_block(s, Inches(5.2), Inches(2.3), Inches(7.6), Inches(4.5), [
    ("No necesita instalación desde tienda de aplicaciones", {'size': 13}),
    ("Funciona en Android e iPhone con modo pantalla completa", {'size': 13}),
    ("Navegación inferior optimizada para pulgar", {'size': 13}),
    ("Carrito persistente aunque cerres el navegador", {'size': 13}),
    ("Notificaciones y acceso rápido desde la pantalla de inicio", {'size': 13}),
    ("Service worker: funciona sin conexión para ver el menú", {'size': 13}),
], size=13, color=C_CREAM, marker="✦", marker_color=C_AMBER, space_after=12)

add_footer(s, 7)

# ============================================================
# SLIDE 8: CIERRE PARA CLIENTES
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
rect(s, 0, 0, SW, Inches(4.2), fill=C_DARK2)
rect(s, 0, Inches(4.2), SW, Inches(0.05), fill=C_AMBER)

text(s, Inches(0.9), Inches(1.0), Inches(11.5), Inches(0.4),
     "¡GRACIAS POR ELEGIRNOS!", size=13, color=C_AMBER, bold=True, font=FONT_DISPLAY)
text(s, Inches(0.9), Inches(1.45), Inches(11.5), Inches(1.0),
     "TORO GALLO", size=44, color=C_WHITE, bold=True, font=FONT_DISPLAY)
text(s, Inches(0.9), Inches(2.55), Inches(11.5), Inches(1.2),
     "Desde 1979 sirviendo a Yaritagua con sabor, tradición y ahora con tecnología para que pedir sea más fácil que nunca.",
     size=17, color=C_CREAM, font=FONT_BODY, line_spacing=1.25)

# CTA
rect(s, Inches(0.9), Inches(4.55), Inches(11.5), Inches(1.75), fill=C_AMBER, round_=True, radius=0.06)
text(s, Inches(1.2), Inches(4.75), Inches(11), Inches(0.4),
     "PIDE AHORA EN TORO GALLO", size=14, color=C_DARK, bold=True, font=FONT_DISPLAY)
text(s, Inches(1.2), Inches(5.25), Inches(11), Inches(0.5),
     "Visita nuestra página web y realiza tu primer pedido en minutos.",
     size=13, color=C_DARK, font=FONT_BODY)

text(s, Inches(1.2), Inches(5.9), Inches(6), Inches(0.3),
     "🌐 Web:", size=11, color=C_DARK, bold=True, font=FONT_BODY)
text(s, Inches(1.2), Inches(6.2), Inches(8), Inches(0.3),
     "http://localhost/TORO%20GALLO%20RESTAURANTE/", size=11, color=C_DARK, font=FONT_BODY)
text(s, Inches(6.5), Inches(5.9), Inches(5), Inches(0.3),
     "💬 WhatsApp:", size=11, color=C_DARK, bold=True, font=FONT_BODY)
text(s, Inches(6.5), Inches(6.2), Inches(6), Inches(0.3),
     "+58 412-5887722", size=11, color=C_DARK, font=FONT_BODY)

add_footer(s, 8)

# ============================================================
# GUARDAR .PPTX
# ============================================================
pptx_path = "C:/xampp/htdocs/TORO GALLO RESTAURANTE/generador_presentacion/Presentacion_Toro_Gallo_Clientes.pptx"
prs.save(pptx_path)
print(f"✓ PPTX Clientes guardado: {pptx_path}")
print(f"  Diapositivas: {len(prs.slides._sldIdLst)}")