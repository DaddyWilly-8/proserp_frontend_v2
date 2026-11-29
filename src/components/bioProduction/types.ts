export type BioStatus = 'active' | 'inactive';

export interface BioFarm {
  id: number;
  name: string;
  address?: string | null;
  status: BioStatus;
  cost_center_id?: number | null;
  cost_center?: { id: number; name: string; type?: string } | null;
  production_units_count?: number;
  users?: { id: number; name: string; email?: string }[];
  input_categories?: { id: number; name: string }[];
  output_categories?: { id: number; name: string }[];
}

export interface BioUnitGroup {
  id: number;
  farm_id: number;
  parent_id?: number | null;
  name: string;
  code?: string | null;
  description?: string | null;
  status: BioStatus;
  /** The full path, e.g. "Line 3 › Group 1". */
  path: string;
  depth: number;
  units_count?: number;
  children_count?: number;
  farm?: { id: number; name: string } | null;
}

export interface BioProductionUnit {
  id: number;
  farm_id: number;
  unit_group_id?: number | null;
  unit_group?: { id: number; name: string; path?: string } | null;
  name: string;
  type: 'pond' | 'cage' | 'tank' | 'house' | 'pen';
  capacity?: number | string | null;
  capacity_unit_id?: number | null;
  capacity_unit?: { id: number; name: string; symbol?: string | null } | null;
  max_batches?: number;
  open_batches?: { id: number; batchNo?: string }[];
  status: BioStatus;
  farm?: { id: number; name: string } | null;
  /** What the unit is set up for; empty means anything. A species with no stages takes every stage. */
  suitability?: { species_template_id: number; species: string; stages: string[] }[];
}

export interface BioMeasurementParameter {
  id: number;
  name: string;
  /** The unit's symbol, kept beside the link to it; text only for a unit typed in before units were chosen from the list. */
  unit_label?: string | null;
  measurement_unit_id?: number | null;
  measurement_unit?: { id: number; name: string; symbol: string } | null;
  unit_types?: BioProductionUnit['type'][] | null;
  decimals: number;
  watch_min?: number | null;
  watch_max?: number | null;
  critical_min?: number | null;
  critical_max?: number | null;
  status: BioStatus;
  sort_order?: number;
}

export type MeasurementStatus = 'ok' | 'watch' | 'critical';

/** Recurring work a stage calls for, such as a net change every so many days. */
export interface BioStageActivity {
  id?: number;
  name: string;
  frequency_days: number | string;
  grace_days?: number | string | null;
  /** The kinds of unit it applies to; none means every unit. */
  unit_types?: string[] | null;
}

export interface BioSpeciesTemplateStage {
  id?: number;
  activities?: BioStageActivity[];
  name: string;
  sequence?: number;
  purpose: 'consumable' | 'bearer';
  expected_duration_days?: number | null;
  entry_weight_g?: number | string | null;
  target_weight_g?: number | string | null;
  normal_mortality_pct?: number | string | null;
  /** Form only: the products chosen as feed, as the picker holds them. */
  useful_life_days?: number | null;
  salvage_value_per_head?: number | string | null;
}

/** A row of the feeding table by fish weight; weights are in the template's unit on the form and grams from the server. */
export interface BioFeedingBand {
  from_weight_g: number | string | null;
  to_weight_g: number | string | null;
  rate_start_pct: number | string | null;
  rate_end_pct?: number | string | null;
  feed_products?: { product_id: number; share_pct?: number | string | null }[];
  feeds?: { product_id: number; share_pct: number; product?: { id: number; name: string } | null }[];
  feed_items?: any[];
}

export interface BioSpeciesTemplate {
  id: number;
  name: string;
  description?: string | null;
  tracking_mode: 'batch' | 'individual';
  count_label?: string;
  weight_unit?: 'g' | 'kg';
  feeding_bands?: BioFeedingBand[] | null;
  status: BioStatus;
  stages_count?: number;
  stages?: BioSpeciesTemplateStage[];
  products?: { id: number; item_name: string; brand?: string | null; model?: string | null; specifications?: string | null; sku?: string | null }[];
  products_count?: number;
}

export interface BioFormProps<T> {
  setOpenDialog: (open: boolean) => void;
  item?: T | null;
}
