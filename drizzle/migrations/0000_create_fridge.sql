CREATE TABLE public.fridge_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'Other',
  source text NOT NULL DEFAULT 'purchase_date',
  purchase_date date NOT NULL DEFAULT current_date,
  expiry_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  shared boolean NOT NULL DEFAULT false,
  alert_enabled boolean NOT NULL DEFAULT true,
  price_sgd numeric NOT NULL DEFAULT 3,
  weight_kg numeric NOT NULL DEFAULT 0.3,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.fridge_items TO service_role;
ALTER TABLE public.fridge_items ENABLE ROW LEVEL SECURITY;