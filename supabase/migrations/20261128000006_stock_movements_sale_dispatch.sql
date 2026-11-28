-- Ensure stock_movements_movement_type_check permits SALE_DISPATCH and all ledger types
ALTER TABLE public.stock_movements
    DROP CONSTRAINT IF EXISTS stock_movements_movement_type_check;

ALTER TABLE public.stock_movements
    ADD CONSTRAINT stock_movements_movement_type_check CHECK (
        movement_type IN (
            'MANUAL_ADJUSTMENT',
            'DAMAGE',
            'CYCLE_COUNT',
            'RETURN_RESTOCK',
            'REVERSAL',
            'PURCHASE_RECEIPT',
            'PROCUREMENT_IN',
            'SALE_DISPATCH',
            'AUDIT_CORRECTION'
        )
    );
