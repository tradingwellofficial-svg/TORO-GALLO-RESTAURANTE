#!/usr/bin/env python3
"""
Generador de presentación ejecutiva para Toro Gallo Restaurante
Stack: python-pptx + Pillow
Formato: 16:9 panorámico, .pptx -> .ppsx
"""

from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.ns import qn
import copy

# ============================================================
# PALETA CORPORATIVA TORO GALLO (extraída de assets/css/app.css)
# ============================================================
C_AMBER   = RGBColor(0xF0, 0xB5, 0x4D)  # --amber
C_DANGER  = RGBColor(0xFF, 0x6F, 0x61)  # --danger
C_GREEN   = RGBColor(0x2E, 0xB6, 0x7D)  # --green
C_CREAM   = RGBColor(0xF8, 0xEC, 0xDB)  # --cream
C_MUTED   = RGBColor(0xB9, 0xA3, 0x8E)  # --muted
C_DARK    = RGBColor(0x12, 0x0D, 0x09)  # fondo oscuro (#120d09)
C_DARK2   = RGBColor(0x1C, 0x14, 0x0C)  # superficie oscuro
C_LINE    = RGBColor(0xF8, 0xEC, 0xDB)  # línea divisoria (alpha baja)
C_WHITE   = RGBColor(0xFF, 0xFF, 0xFF)
C_BLACK   = RGBColor(0x0A, 0x07, 0x05)

# Tipografía
FONT_DISPLAY = "Bebas Neue"  # fallback: Arial Black
FONT_BODY    = "Manrope"     # fallback: Segoe UI / Arial

# Dimensiones 16:9
SW = Inches(13.333)  # ancho
SH = Inches(7.5)     # alto

prs = Presentation()
prs.slide_width = SW
prs.slide_height = SH
BLANK = prs.slide_layouts[6]


def add_slide():
    return prs.slides.add_slide(BLANK)


def rect(slide, x, y, w, h, fill=None, line=None, line_w=None, shadow=False, round_=False, radius=0.08):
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
    """runs: str o lista de (texto, dict_overrides)"""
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


def bullet_block(slide, x, y, w, h, items, size=14, color=C_WHITE, marker="▸", marker_color=C_AMBER,
                 line_spacing=1.15, space_after=8, font=FONT_BODY):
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
        # marker
        rm = p.add_run(); rm.text = marker + "  "
        rm.font.size = Pt(overrides.get('size', size)); rm.font.bold = True
        rm.font.color.rgb = overrides.get('marker_color', marker_color); rm.font.name = font
        # text (soporta runs: lista de (texto, estilo))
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


def add_footer(slide, page_num, total=10, note="TORO GALLO · Plataforma Integral de Pedidos, Inventario y Delivery"):
    rect(slide, 0, SH - Inches(0.32), SW, Inches(0.32), fill=C_DARK)
    text(slide, Inches(0.5), SH - Inches(0.32), Inches(9), Inches(0.32),
         note, size=9, color=C_MUTED, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.MIDDLE, font=FONT_BODY)
    text(slide, SW - Inches(1.5), SH - Inches(0.32), Inches(1), Inches(0.32),
         f"{page_num} / {total}", size=9, color=C_MUTED, align=PP_ALIGN.RIGHT, anchor=MSO_ANCHOR.MIDDLE, font=FONT_BODY)


def header(slide, kicker, title, subtitle=None):
    # banda superior sutil
    rect(slide, 0, 0, SW, Inches(1.15), fill=C_DARK)
    rect(slide, 0, Inches(1.15), SW, Inches(0.06), fill=C_AMBER)
    text(slide, Inches(0.55), Inches(0.22), SW - Inches(1), Inches(0.3),
         kicker.upper(), size=11, color=C_AMBER, bold=True, font=FONT_DISPLAY)
    text(slide, Inches(0.55), Inches(0.5), SW - Inches(1), Inches(0.6),
         title, size=27, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    if subtitle:
        text(slide, Inches(0.55), Inches(1.02), SW - Inches(1), Inches(0.3),
             subtitle, size=12, color=C_MUTED, font=FONT_BODY)


# ============================================================
# SLIDE 1: PORTADA EJECUTIVA
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
# fondo con círculos decorativos
for cx, cy, r, col in [
    (Inches(10.5), Inches(-1.5), Inches(4), C_DARK2),
    (Inches(-1.5), Inches(6.5), Inches(4), C_DARK2),
]:
    c = s.shapes.add_shape(MSO_SHAPE.OVAL, cx, cy, r, r)
    c.fill.solid(); c.fill.fore_color.rgb = col
    c.line.fill.background(); c.shadow.inherit = False

# acento ámbar
rect(s, 0, Inches(2.55), SW, Inches(0.05), fill=C_AMBER)

# logo simulado (círculo con gallo estilizado usando formas)
logo = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(0.9), Inches(0.7), Inches(1.9), Inches(1.9))
logo.fill.solid(); logo.fill.fore_color.rgb = C_AMBER
logo.line.color.rgb = C_DARK; logo.line.width = Pt(3)
logo.shadow.inherit = False

text(s, Inches(0.9), Inches(0.7), Inches(1.9), Inches(1.9), "TG",
     size=56, color=C_DARK, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, font=FONT_DISPLAY)

text(s, Inches(3.1), Inches(0.85), Inches(8), Inches(0.5),
     "TORO GALLO", size=40, color=C_WHITE, bold=True, font=FONT_DISPLAY)
text(s, Inches(3.1), Inches(1.35), Inches(9), Inches(0.35),
     "Desde 1979 · Yaritagua, Yaracuy, Venezuela", size=14, color=C_MUTED, font=FONT_BODY)

# título principal
text(s, Inches(0.9), Inches(3.1), Inches(11.5), Inches(1.6),
     [("Plataforma Integral de ", {}),
      ("Pedidos, Inventario y Delivery", {'bold': True, 'color': C_AMBER})],
     size=40, color=C_WHITE, font=FONT_DISPLAY, line_spacing=1.05)

text(s, Inches(0.9), Inches(4.55), Inches(11.5), Inches(0.8),
     "Digitalización completa de la operación del restaurante: catálogo interactivo, carrito inteligente, "
     "panel administrativo en tiempo real, gestión de inventario con trazabilidad y logística de delivery con GPS.",
     size=15, color=C_CREAM, font=FONT_BODY, line_spacing=1.25)

# tarjetas de métricas clave
metrics = [
    ("13+", "Categorías del menú"),
    ("90+", "Productos disponibles"),
    ("3", "Modalidades de pedido"),
    ("8", "Zonas de cobertura delivery"),
    ("1.1.3", "Versión del sistema"),
]
mw = Inches(2.18)
gap = Inches(0.15)
start_x = Inches(0.9)
for i, (val, lbl) in enumerate(metrics):
    mx = start_x + i * (mw + gap)
    rect(s, mx, Inches(5.7), mw, Inches(1.05), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.12)
    text(s, mx, Inches(5.82), mw, Inches(0.45), val, size=24, color=C_AMBER, bold=True,
         align=PP_ALIGN.CENTER, font=FONT_DISPLAY)
    text(s, mx, Inches(6.32), mw, Inches(0.4), lbl, size=9.5, color=C_MUTED,
         align=PP_ALIGN.CENTER, font=FONT_BODY)

add_footer(s, 1)

# ============================================================
# SLIDE 2: DESAFÍO OPERATIVO vs SOLUCIÓN
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Contexto del negocio", "El desafío operativo frente a nuestra solución")

# Dos columnas
col_w = Inches(6.05)
gap = Inches(0.23)
x1 = Inches(0.55); x2 = Inches(6.75)
y = Inches(1.65); h = Inches(5.05)

# Columna izquierda: Desafío
rect(s, x1, y, col_w, h, fill=C_DARK2, line=RGBColor(0x3A, 0x2E, 0x22), line_w=Pt(0.75), round_=True, radius=0.045)
rect(s, x1, y, col_w, Inches(0.55), fill=C_DANGER, round_=True, radius=0.045)
# ajustar redondeo solo arriba
text(s, x1 + Inches(0.25), y + Inches(0.12), col_w - Inches(0.5), Inches(0.35),
     "PROCESOS MANUALES", size=14, color=C_WHITE, bold=True, font=FONT_DISPLAY)
bullet_block(s, x1 + Inches(0.25), y + Inches(0.8), col_w - Inches(0.5), h - Inches(1), [
    ("Comandas en papel y notas de WhatsApp", {'size': 13}),
    ("Riesgo de errores en preparaciones", {'size': 13}),
    ("Sin visibilidad de stock en tiempo real", {'size': 13}),
    ("Difícil seguimiento de delivery y repartidores", {'size': 13}),
    ("Falta de métricas de ventas y fidelidad", {'size': 13}),
    ("No hay control de zonas de cobertura ni tarifas", {'size': 13}),
], size=13, color=C_CREAM, marker="✗", marker_color=C_DANGER, space_after=12)

# Columna derecha: Solución
rect(s, x2, y, col_w, h, fill=C_DARK2, line=C_AMBER, line_w=Pt(1.2), round_=True, radius=0.045)
rect(s, x2, y, col_w, Inches(0.55), fill=C_GREEN, round_=True, radius=0.045)
text(s, x2 + Inches(0.25), y + Inches(0.12), col_w - Inches(0.5), Inches(0.35),
     "SISTEMA DIGITALIZADO", size=14, color=C_WHITE, bold=True, font=FONT_DISPLAY)
bullet_block(s, x2 + Inches(0.25), y + Inches(0.8), col_w - Inches(0.5), h - Inches(1), [
    ("Catálogo web con personalización de platos", {'size': 13}),
    ("Carrito persistente y cálculo automático de totales", {'size': 13}),
    ("Inventario sincronizado con alertas de stock", {'size': 13}),
    ("Panel de administración y seguimiento de órdenes", {'size': 13}),
    ("Delivery con GPS, zonas de cobertura y reparto asignado", {'size': 13}),
    ("Fidelidad de clientes y reseñas de productos y pedidos", {'size': 13}),
], size=13, color=C_CREAM, marker="✓", marker_color=C_GREEN, space_after=12)

add_footer(s, 2)

# ============================================================
# SLIDE 3: ECOSISTEMA DEL SISTEMA
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Arquitectura de flujo", "Ecosistema del sistema — Visión general")

# Tres etapas: Cliente → Administración → Delivery
steps = [
    ("CLIENTE", "index.php", "Catálogo, carrito, checkout con GPS, pagos, fidelidad y reseñas", C_AMBER),
    ("ADMINISTRACIÓN", "admin/#orders", "Recepción de órdenes, estados, inventario, repartidores y métricas", C_GREEN),
    ("DESPATCH / DELIVERY", "transporte/", "Asignación de pedidos, etapas selladas y confirmación de entrega", C_DANGER),
]
cw = Inches(4.0)
gap = Inches(0.15)
start_x = Inches(0.55)
y_card = Inches(1.85)
ch = Inches(2.6)

for i, (label, path, desc, col) in enumerate(steps):
    cx = start_x + i * (cw + gap)
    rect(s, cx, y_card, cw, ch, fill=C_DARK2, line=col, line_w=Pt(1.5), round_=True, radius=0.06)
    # icono numérico
    circ = s.shapes.add_shape(MSO_SHAPE.OVAL, cx + Inches(0.25), y_card + Inches(0.25), Inches(0.55), Inches(0.55))
    circ.fill.solid(); circ.fill.fore_color.rgb = col
    circ.line.fill.background(); circ.shadow.inherit = False
    text(s, cx + Inches(0.25), y_card + Inches(0.25), Inches(0.55), Inches(0.55), str(i + 1),
         size=20, color=C_DARK, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, font=FONT_DISPLAY)
    text(s, cx + Inches(0.95), y_card + Inches(0.25), cw - Inches(1.2), Inches(0.4),
         label, size=15, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    text(s, cx + Inches(0.95), y_card + Inches(0.72), cw - Inches(1.2), Inches(0.3),
         path, size=11, color=col, bold=True, font=FONT_BODY)
    text(s, cx + Inches(0.25), y_card + Inches(1.25), cw - Inches(0.5), Inches(1.3),
         desc, size=12.5, color=C_CREAM, font=FONT_BODY, line_spacing=1.2)

# flechas entre tarjetas
for i in range(2):
    ax = start_x + i * (cw + gap) + cw + Inches(0.02)
    ar = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, ax, y_card + Inches(1.15), Inches(0.12), Inches(0.35))
    ar.fill.solid(); ar.fill.fore_color.rgb = C_MUTED
    ar.line.fill.background(); ar.shadow.inherit = False

# flecha cíclica de retorno (delivery → cliente)
rect(s, Inches(0.55), Inches(4.85), Inches(12.25), Inches(1.85), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.08)
text(s, Inches(0.85), Inches(5.0), Inches(11.5), Inches(0.4),
     "CICLO DE ENTREGA CERRADO", size=13, color=C_AMBER, bold=True, font=FONT_DISPLAY)
bullet_block(s, Inches(0.85), Inches(5.45), Inches(11.8), Inches(1.1), [
    ("El cliente recibe su pedido y puede calificar comida, atención y delivery.", {'size': 12}),
    ("La orden se sincroniza automáticamente con el estado de entrega y la fidelidad se acredita.", {'size': 12}),
], size=12, color=C_CREAM, marker="→", marker_color=C_AMBER, space_after=6)

add_footer(s, 3)

# ============================================================
# SLIDE 4: EXPERIENCIA DEL CLIENTE
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Módulo público", "Experiencia del cliente (index.php)")

# Mockup de tarjetas de funcionalidad (sin capturas, representaciones visuales)
features = [
    ("Catálogo digital", "13 categorías y 90+ productos con emojis, precios en USD/Bs y variantes de opciones.", C_AMBER),
    ("Carrito inteligente", "Persistente en localStorage, revalidación de precios y pago mixto (hasta 2 métodos).", C_GREEN),
    ("Checkout con GPS", "Ubicación, mapa interactivo, zona de cobertura, tarifa y ETA en tiempo real.", C_DANGER),
    ("Experiencia móvil", "PWA instalable, navegación inferior, menú de cuenta y seguimiento por código.", C_MUTED),
]
cw = Inches(3.0)
ch = Inches(2.5)
gap_x = Inches(0.15)
gap_y = Inches(0.2)
start_x = Inches(0.55)
start_y = Inches(1.75)

for i, (title, desc, col) in enumerate(features):
    row = i // 2; col_i = i % 2
    cx = start_x + col_i * (cw + gap_x)
    cy = start_y + row * (ch + gap_y)
    rect(s, cx, cy, cw, ch, fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.07)
    rect(s, cx, cy, Inches(0.07), ch, fill=col)
    circ = s.shapes.add_shape(MSO_SHAPE.OVAL, cx + Inches(0.22), cy + Inches(0.22), Inches(0.42), Inches(0.42))
    circ.fill.solid(); circ.fill.fore_color.rgb = col
    circ.line.fill.background(); circ.shadow.inherit = False
    text(s, cx + Inches(0.22), cy + Inches(0.22), Inches(0.42), Inches(0.42), "✦",
         size=14, color=C_DARK, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, font=FONT_DISPLAY)
    text(s, cx + Inches(0.78), cy + Inches(0.22), cw - Inches(1), Inches(0.4),
         title, size=15, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    text(s, cx + Inches(0.22), cy + Inches(0.78), cw - Inches(0.44), Inches(1.6),
         desc, size=11.5, color=C_CREAM, font=FONT_BODY, line_spacing=1.15)

# Nota de PWA
rect(s, Inches(0.55), Inches(6.35), Inches(12.25), Inches(0.75), fill=C_DARK2, line=C_AMBER, line_w=Pt(0.75), round_=True, radius=0.12)
text(s, Inches(0.85), Inches(6.45), Inches(11.8), Inches(0.6),
     [("PWA instalable: ", {'bold': True, 'color': C_AMBER}),
      ("manifiesto, service worker, íconos 192/512 y modo standalone para Android e iPhone.", {})],
     size=12, color=C_WHITE, font=FONT_BODY, anchor=MSO_ANCHOR.MIDDLE)

add_footer(s, 4)

# ============================================================
# SLIDE 5: PANEL ADMINISTRATIVO
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Centro de control", "Panel administrativo (admin/#orders)")

# Funcionalidades del admin
admin_features = [
    ("Gestión de órdenes", "Recepción, filtrado por estado/pago, avance de estados y reenvío de comandas.", C_AMBER),
    ("Inventario en tiempo real", "Stock por insumo, valor total, caducidad, movimientos y alertas de vencimiento.", C_GREEN),
    ("Repartidores (Delivery)", "Fichas completas, disponibilidad, asignación de pedidos y etapas selladas.", C_DANGER),
    ("Usuarios y permisos", "Roles (Administrador, Encargado, Cajero) y permisos por módulo con control de acceso.", C_MUTED),
]
cw = Inches(3.0)
ch = Inches(2.15)
gap_x = Inches(0.15)
gap_y = Inches(0.2)
start_x = Inches(0.55)
start_y = Inches(1.75)

for i, (title, desc, col) in enumerate(admin_features):
    row = i // 2; col_i = i % 2
    cx = start_x + col_i * (cw + gap_x)
    cy = start_y + row * (ch + gap_y)
    rect(s, cx, cy, cw, ch, fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.07)
    rect(s, cx, cy, Inches(0.07), ch, fill=col)
    circ = s.shapes.add_shape(MSO_SHAPE.OVAL, cx + Inches(0.22), cy + Inches(0.22), Inches(0.42), Inches(0.42))
    circ.fill.solid(); circ.fill.fore_color.rgb = col
    circ.line.fill.background(); circ.shadow.inherit = False
    text(s, cx + Inches(0.22), cy + Inches(0.22), Inches(0.42), Inches(0.42), "⌘",
         size=14, color=C_DARK, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, font=FONT_DISPLAY)
    text(s, cx + Inches(0.78), cy + Inches(0.22), cw - Inches(1), Inches(0.4),
         title, size=14.5, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    text(s, cx + Inches(0.22), cy + Inches(0.72), cw - Inches(0.44), Inches(1.35),
         desc, size=11, color=C_CREAM, font=FONT_BODY, line_spacing=1.15)

# métricas del admin
rect(s, Inches(0.55), Inches(6.2), Inches(12.25), Inches(0.9), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.1)
text(s, Inches(0.85), Inches(6.3), Inches(4), Inches(0.3),
     "VENTAS HOY", size=11, color=C_AMBER, bold=True, font=FONT_DISPLAY)
text(s, Inches(0.85), Inches(6.6), Inches(4), Inches(0.4), "$0.00", size=20, color=C_WHITE, bold=True, font=FONT_DISPLAY)

text(s, Inches(4.6), Inches(6.3), Inches(4), Inches(0.3),
     "PEDIDOS ACTIVOS", size=11, color=C_AMBER, bold=True, font=FONT_DISPLAY)
text(s, Inches(4.6), Inches(6.6), Inches(4), Inches(0.4), "0", size=20, color=C_WHITE, bold=True, font=FONT_DISPLAY)

text(s, Inches(8.6), Inches(6.3), Inches(4), Inches(0.3),
     "STOCK BAJO", size=11, color=C_AMBER, bold=True, font=FONT_DISPLAY)
text(s, Inches(8.6), Inches(6.6), Inches(4), Inches(0.4), "0", size=20, color=C_WHITE, bold=True, font=FONT_DISPLAY)

add_footer(s, 5)

# ============================================================
# SLIDE 6: GESTIÓN DE INVENTARIO
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Control de insumos", "Gestión inteligente de inventario")

# Izquierda: características
rect(s, Inches(0.55), Inches(1.75), Inches(6.1), Inches(4.9), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.05)
text(s, Inches(0.85), Inches(2.0), Inches(5.5), Inches(0.4),
     "CARACTERÍSTICAS CLAVE", size=15, color=C_AMBER, bold=True, font=FONT_DISPLAY)
bullet_block(s, Inches(0.85), Inches(2.55), Inches(5.5), Inches(4.0), [
    ("Unidades exactas: kg, g, L, ml y unidades (und)", {'size': 13}),
    ("Costo unitario y valor total por insumo e inventario general", {'size': 13}),
    ("Fecha de caducidad con alertas de vencido y por vencer", {'size': 13}),
    ("Movimientos de entrada, salida y ajuste con trazabilidad", {'size': 13}),
    ("Descuento automático de stock al confirmar pedidos", {'size': 13}),
    ("Sincronización de disponibilidad en el menú (agotados)", {'size': 13}),
], size=13, color=C_CREAM, marker="▸", marker_color=C_AMBER, space_after=12)

# Derecha: diagrama de flujo de inventario
rect(s, Inches(6.95), Inches(1.75), Inches(5.85), Inches(4.9), fill=C_DARK2, line=C_GREEN, line_w=Pt(1.2), round_=True, radius=0.05)
text(s, Inches(7.25), Inches(2.0), Inches(5.3), Inches(0.4),
     "FLUJO DE INVENTARIO", size=15, color=C_GREEN, bold=True, font=FONT_DISPLAY)

steps_inv = [
    ("Compra / Entrada", "Registro de insumos", C_GREEN),
    ("Almacenamiento", "Stock y fecha de caducidad", C_AMBER),
    ("Venta / Salida", "Descuento al confirmar pedido", C_DANGER),
    ("Alerta", "Stock bajo o por vencer", C_DANGER),
]
y_step = Inches(2.65)
for i, (t1, t2, col) in enumerate(steps_inv):
    cy = y_step + i * Inches(0.95)
    rect(s, Inches(7.15), cy + Inches(0.2), Inches(0.08), Inches(0.5), fill=col)
    text(s, Inches(7.35), cy, Inches(2.6), Inches(0.4), t1, size=13, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    text(s, Inches(7.35), cy + Inches(0.38), Inches(2.6), Inches(0.4), t2, size=11, color=C_MUTED, font=FONT_BODY)
    if i < 3:
        ar = s.shapes.add_shape(MSO_SHAPE.DOWN_ARROW, Inches(8.35), cy + Inches(0.55), Inches(0.2), Inches(0.25))
        ar.fill.solid(); ar.fill.fore_color.rgb = C_MUTED
        ar.line.fill.background(); ar.shadow.inherit = False

add_footer(s, 6)

# ============================================================
# SLIDE 7: LOGÍSTICA Y DELIVERY
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Logística de entrega", "Módulo de Delivery y repartidores")

# Mapa de zonas (representación visual)
rect(s, Inches(0.55), Inches(1.75), Inches(6.1), Inches(4.9), fill=C_DARK2, line=C_AMBER, line_w=Pt(1), round_=True, radius=0.05)
text(s, Inches(0.85), Inches(2.0), Inches(5.5), Inches(0.4),
     "ZONAS DE COBERTURA", size=15, color=C_AMBER, bold=True, font=FONT_DISPLAY)
zones = [
    ("Yaritagua · Centro", "$2.00", "25–40 min", C_AMBER),
    ("Cimarrón Andresote", "$2.50", "30–45 min", C_GREEN),
    ("La Villa / El Cardonal", "$3.00", "35–50 min", C_MUTED),
    ("San Andrés / El Rodeo", "$3.00", "35–50 min", C_MUTED),
    ("Guama", "$4.00", "45–60 min", C_DANGER),
    ("Chivacoa / Urachiche", "$7.00", "60–90 min", C_DANGER),
    ("Otra zona", "Coordinar", "WhatsApp", C_MUTED),
]
zy = Inches(2.6)
for i, (name, fee, eta, col) in enumerate(zones):
    cy = zy + i * Inches(0.62)
    rect(s, Inches(0.85), cy, Inches(0.12), Inches(0.12), fill=col, round_=True, radius=0.5)
    text(s, Inches(1.05), cy - Inches(0.06), Inches(2.8), Inches(0.3), name, size=12, color=C_WHITE, bold=True, font=FONT_BODY)
    text(s, Inches(3.9), cy - Inches(0.06), Inches(1.2), Inches(0.3), fee, size=11, color=col, bold=True, font=FONT_BODY)
    text(s, Inches(5.2), cy - Inches(0.06), Inches(1.4), Inches(0.3), eta, size=10, color=C_MUTED, font=FONT_BODY)

# Derecha: etapas del repartidor
rect(s, Inches(6.95), Inches(1.75), Inches(5.85), Inches(4.9), fill=C_DARK2, line=C_GREEN, line_w=Pt(1.2), round_=True, radius=0.05)
text(s, Inches(7.25), Inches(2.0), Inches(5.3), Inches(0.4),
     "ETAPAS DEL REPARTIDOR", size=15, color=C_GREEN, bold=True, font=FONT_DISPLAY)

stages = [
    ("Recibido en restaurante", "🏪"),
    ("En camino al cliente", "🛵"),
    ("Entregado al cliente", "📦"),
    ("Entrega confirmada", "✅"),
]
sy = Inches(2.7)
for i, (stage, icon) in enumerate(stages):
    cy = sy + i * Inches(0.95)
    rect(s, Inches(7.15), cy, Inches(5.35), Inches(0.72), fill=C_DARK, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.12)
    text(s, Inches(7.35), cy, Inches(0.5), Inches(0.72), icon, size=20, color=C_GREEN, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    text(s, Inches(7.95), cy, Inches(4.4), Inches(0.72), stage, size=13, color=C_CREAM, bold=True, anchor=MSO_ANCHOR.MIDDLE, font=FONT_BODY)
    if i < 3:
        ar = s.shapes.add_shape(MSO_SHAPE.DOWN_ARROW, Inches(9.6), cy + Inches(0.75), Inches(0.2), Inches(0.18))
        ar.fill.solid(); ar.fill.fore_color.rgb = C_GREEN
        ar.line.fill.background(); ar.shadow.inherit = False

add_footer(s, 7)

# ============================================================
# SLIDE 8: ARQUITECTURA TECNOLÓGICA
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Stack técnico", "Arquitectura tecnológica y rendimiento")

# Capas del stack
layers = [
    ("CLIENTE", "HTML5 · CSS3 · JavaScript vanilla · Leaflet (mapa local) · PWA", C_AMBER),
    ("API", "PHP 8 · Front controller JSON · Endpoints públicos, admin y repartidores", C_GREEN),
    ("BASE DE DATOS", "MySQL / MariaDB · 20+ tablas · Transacciones · Integridad referencial", C_DANGER),
    ("SEGURIDAD", "Sesiones PHP · CSRF token · Contraseñas hash (password_verify) · Roles y permisos", C_MUTED),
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
    text(s, cx + Inches(0.25), cy + Inches(0.18), cw - Inches(0.5), Inches(0.35),
         name, size=14, color=col, bold=True, font=FONT_DISPLAY)
    text(s, cx + Inches(0.25), cy + Inches(0.6), cw - Inches(0.5), Inches(0.8),
         desc, size=10.5, color=C_CREAM, font=FONT_BODY, line_spacing=1.1)

# Versión y specs
rect(s, Inches(0.55), Inches(4.95), Inches(12.25), Inches(1.85), fill=C_DARK2, line=C_LINE, line_w=Pt(0.75), round_=True, radius=0.08)
text(s, Inches(0.85), Inches(5.1), Inches(6), Inches(0.3),
     "ESPECIFICACIONES DEL SISTEMA", size=13, color=C_AMBER, bold=True, font=FONT_DISPLAY)
specs = [
    ("Versión", "1.1.3"),
    ("Entorno", "XAMPP · Apache + MySQL · PHP 8"),
    ("Sesión", "PHP nativa + CSRF en POST"),
    ("Pagos", "Pago Móvil, Zelle, Efectivo USD, Punto de venta, C2P, Pago mixto"),
    ("Caché", "Service worker + caché de direcciones (Nominatim, 30 días)"),
]
sx = Inches(0.85)
sy = Inches(5.5)
for i, (k, v) in enumerate(specs):
    col_i = i // 3
    row_i = i % 3
    cx = sx + col_i * Inches(3.05)
    cy = sy + row_i * Inches(0.42)
    text(s, cx, cy, Inches(1.5), Inches(0.35), k + ":", size=11, color=C_MUTED, bold=True, font=FONT_BODY)
    text(s, cx + Inches(1.55), cy, Inches(3.0), Inches(0.35), v, size=11, color=C_WHITE, font=FONT_BODY)

add_footer(s, 8)

# ============================================================
# SLIDE 9: BENEFICIOS E IMPACTO
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)
header(s, "Valor de negocio", "Beneficios e impacto en el restaurante")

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
    text(s, start_x + Inches(0.8), cy + Inches(0.15), cw - Inches(1), Inches(0.4),
         title, size=15, color=C_WHITE, bold=True, font=FONT_DISPLAY)
    text(s, start_x + Inches(0.22), cy + Inches(0.62), cw - Inches(0.44), Inches(0.8),
         desc, size=11.5, color=C_CREAM, font=FONT_BODY, line_spacing=1.1)

add_footer(s, 9)

# ============================================================
# SLIDE 10: CIERRE Y DEMOSTRACIÓN
# ============================================================
s = add_slide()
rect(s, 0, 0, SW, SH, fill=C_DARK)

# gran cita
rect(s, 0, 0, SW, Inches(4.2), fill=C_DARK2)
rect(s, 0, Inches(4.2), SW, Inches(0.05), fill=C_AMBER)

text(s, Inches(0.9), Inches(1.0), Inches(11.5), Inches(0.4),
     "RESUMEN EJECUTIVO", size=13, color=C_AMBER, bold=True, font=FONT_DISPLAY)
text(s, Inches(0.9), Inches(1.45), Inches(11.5), Inches(1.0),
     "Toro Gallo Restaurante", size=44, color=C_WHITE, bold=True, font=FONT_DISPLAY)
text(s, Inches(0.9), Inches(2.5), Inches(11.5), Inches(1.2),
     "Una plataforma completa que digitaliza pedidos, inventario y delivery — preservando la tradición desde 1979.",
     size=17, color=C_CREAM, font=FONT_BODY, line_spacing=1.25)

# CTA
rect(s, Inches(0.9), Inches(4.55), Inches(11.5), Inches(1.75), fill=C_AMBER, round_=True, radius=0.06)
text(s, Inches(1.2), Inches(4.75), Inches(11), Inches(0.4),
     "PRÓXIMO PASO: DEMOSTRACIÓN EN VIVO", size=14, color=C_DARK, bold=True, font=FONT_DISPLAY)
text(s, Inches(1.2), Inches(5.25), Inches(11), Inches(0.5),
     "Acceda al sistema y pruebe el flujo completo: menú → pedido → administración → delivery.",
     size=13, color=C_DARK, font=FONT_BODY)

# credenciales de acceso
text(s, Inches(1.2), Inches(5.85), Inches(5), Inches(0.3),
     "Administrador:", size=11, color=C_DARK, bold=True, font=FONT_BODY)
text(s, Inches(1.2), Inches(6.15), Inches(5), Inches(0.3),
     "admin@torogallo.com / ToroGallo1979!", size=11, color=C_DARK, font=FONT_BODY)
text(s, Inches(6.5), Inches(5.85), Inches(5), Inches(0.3),
     "URL local:", size=11, color=C_DARK, bold=True, font=FONT_BODY)
text(s, Inches(6.5), Inches(6.15), Inches(6), Inches(0.3),
     "http://localhost/TORO%20GALLO%20RESTAURANTE/", size=11, color=C_DARK, font=FONT_BODY)

add_footer(s, 10)

# ============================================================
# GUARDAR .PPTX
# ============================================================
pptx_path = "C:/xampp/htdocs/TORO GALLO RESTAURANTE/generador_presentacion/Presentacion_Toro_Gallo_Restaurante.pptx"
prs.save(pptx_path)
print(f"✓ PPTX guardado: {pptx_path}")
print(f"  Diapositivas: {len(prs.slides.__iter__.__self__._sldIdLst)}")