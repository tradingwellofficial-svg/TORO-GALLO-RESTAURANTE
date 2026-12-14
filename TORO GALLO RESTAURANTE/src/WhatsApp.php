<?php

final class WhatsApp
{
    public static function comandaUrl(array $order): string
    {
        return 'https://wa.me/' . preg_replace('/\D+/', '', (string)Settings::get('whatsapp_number', '584125887722'))
            . '?text=' . rawurlencode(self::comanda($order));
    }

    public static function comanda(array $order): string
    {
        $type = order_type_label($order['order_type'] ?? 'delivery');
        $lines = [];
        $lines[] = '*TORO GALLO · NUEVO PEDIDO*';
        $lines[] = 'Pedido: *' . ($order['code'] ?? '') . '*';
        $lines[] = 'Tipo: ' . $type;
        $lines[] = 'Cliente: ' . ($order['customer_name'] ?? '');
        $lines[] = 'Teléfono: ' . ($order['customer_phone'] ?? '');
        if (!empty($order['customer_cedula'])) {
            $lines[] = 'Cédula: ' . $order['customer_cedula'];
        }
        $lines[] = '';

        if (($order['order_type'] ?? '') === 'delivery') {
            $lines[] = '*Delivery*';
            $lines[] = 'Zona: ' . ($order['delivery_zone_name'] ?? '');
            $lines[] = 'Dirección: ' . ($order['delivery_address'] ?? '');
            if (!empty($order['delivery_reference'])) {
                $lines[] = 'Referencia: ' . $order['delivery_reference'];
            }
        } elseif (($order['order_type'] ?? '') === 'pickup') {
            $lines[] = '*Retiro Express* · ' . ($order['requested_time'] ?? 'Lo antes posible');
            $lines[] = 'Vía de servicio, frente al elevado de Yaritagua.';
        } else {
            $lines[] = '*En el local*';
            $lines[] = 'Mesa: ' . ($order['dinein_table'] ?? '');
            if (!empty($order['dinein_guests'])) {
                $lines[] = 'Personas: ' . $order['dinein_guests'];
            }
        }
        $lines[] = '';
        $lines[] = '*PEDIDO*';

        foreach (($order['items'] ?? []) as $item) {
            $title = (int)$item['quantity'] . 'x ' . $item['product_name'];
            if (!empty($item['variant_name'])) {
                $title .= ' (' . $item['variant_name'] . ')';
            }
            $lines[] = $title . ' · $' . number_format((float)$item['line_total'], 2);
            $grouped = [];
            foreach (($item['options'] ?? []) as $option) {
                $grouped[$option['group_name']][] = $option['option_name'];
            }
            foreach ($grouped as $groupName => $names) {
                $lines[] = '   · ' . $groupName . ': ' . implode(', ', $names);
            }
            if (!empty($item['notes'])) {
                $lines[] = '   · Nota: ' . $item['notes'];
            }
        }

        $lines[] = '';
        $lines[] = 'Subtotal: $' . number_format((float)($order['subtotal'] ?? 0), 2);
        if ((float)($order['delivery_fee'] ?? 0) > 0) {
            $lines[] = 'Delivery: $' . number_format((float)$order['delivery_fee'], 2);
        }
        if ((float)($order['discount'] ?? 0) > 0) {
            $lines[] = 'Descuento: -$' . number_format((float)$order['discount'], 2);
        }
        $lines[] = '*TOTAL USD: $' . number_format((float)($order['total_usd'] ?? 0), 2) . '*';
        $lines[] = '*TOTAL Bs: ' . number_format((float)($order['total_bs'] ?? 0), 2, ',', '.') . '*';
        $lines[] = 'Tasa: ' . number_format((float)($order['exchange_rate'] ?? 0), 2, ',', '.') . ' Bs/USD';
        $lines[] = '';
        $lines[] = '*PAGO*';
        foreach (($order['payments'] ?? []) as $payment) {
            $label = payment_method_label($payment['method'] ?? '');
            $label .= ' · $' . number_format((float)($payment['amount_usd'] ?? 0), 2);
            if (!empty($payment['bank'])) {
                $label .= ' · ' . $payment['bank'];
            }
            if (!empty($payment['reference'])) {
                $label .= ' · Ref. ' . $payment['reference'];
            }
            if (!empty($payment['proof_path'])) {
                $label .= ' · Comprobante cargado';
            }
            $lines[] = $label;
        }
        $lines[] = 'Estado del pago: ' . payment_status_label($order['payment_status'] ?? 'pending');

        if (!empty($order['notes'])) {
            $lines[] = '';
            $lines[] = 'Nota del pedido: ' . $order['notes'];
        }
        $lines[] = '';
        $lines[] = (string)Settings::get('whatsapp_order_footer', '¡Gracias por elegir TORO GALLO desde 1979!');
        return implode("\n", $lines);
    }
}
