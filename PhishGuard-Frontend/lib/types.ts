type Numeric = number | string;
type OptionalMetric = Numeric | null;
export interface User {
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
export interface Model {
  model_id: string;
  model_name: string;
  version: string;
  algorithm: string;
  accuracy: OptionalMetric;
  precision_score: OptionalMetric;
  recall_score: OptionalMetric;
  f1_score: OptionalMetric;
  roc_auc: OptionalMetric;
  is_active: boolean;
  created_at: string;
}
export interface Check {
  check_id: string;
  user_id: string | null;
  original_url: string;
  normalized_url: string;
  domain: string | null;
  status: string;
  checked_at: string;
}
export interface Prediction {
  prediction_id: string;
  check_id: string;
  model_id: string;
  predicted_label: string;
  phishing_probability: Numeric;
  risk_level: string;
  threshold_used: OptionalMetric;
  risk_threshold_low: OptionalMetric;
  risk_threshold_high: OptionalMetric;
  shap_explanation: unknown;
  predicted_at: string;
}
export interface Report {
  report_id: string;
  check_id: string;
  user_id: string | null;
  reason: string | null;
  status: string;
  reported_at: string;
  reviewed_at: string | null;
}
export interface Alert {
  alert_id: string;
  check_id: string;
  user_id: string | null;
  alert_type: string;
  message: string;
  severity: string;
  is_read: boolean;
  created_at: string;
}
export interface Features {
  feature_id: string;
  check_id: string;
  created_at: string;
  feature_values: unknown;
  digit_ratio: OptionalMetric;
  url_length: number | null;
  domain_length: number | null;
  path_length: number | null;
  query_length: number | null;
  dot_count: number | null;
  hyphen_count: number | null;
  underscore_count: number | null;
  at_symbol_count: number | null;
  slash_count: number | null;
  digit_count: number | null;
  subdomain_count: number | null;
  domain_hyphen_count: number | null;
  keyword_count: number | null;
  suspicious_keyword_count: number | null;
  has_ip: boolean | null;
  has_at_symbol: boolean | null;
  has_suspicious_keyword: boolean | null;
  has_https: boolean | null;
}
export interface Snapshot {
  current: string | null;
  users: User[];
  url_checks: Check[];
  model_versions: Model[];
  prediction_results: Prediction[];
  url_features: Features[];
  phishing_reports: Report[];
  alerts: Alert[];
}
export interface CreatePhishingReportRequest {
  check_id: string;
  reason: string;
}
export interface ReportFormValues {
  original_url: string;
  category: string;
  reason: string;
  email: string;
}
export interface Commands {
  session: null;
  login: { email: string; password: string };
  register: { email: string; password: string; full_name: string };
  logout: null;
  check: { original_url: string };
  report: CreatePhishingReportRequest;
  review: { report_id: string; status: "approved" | "rejected" };
  account: { user_id: string; is_active: boolean };
  read: { alert_id: string };
  reset: null;
}
export type Command = {
  [K in keyof Commands]: { action: K; body: Commands[K] };
}[keyof Commands];
export type Service = (
  command: Command,
) => Promise<{ data: Snapshot; check_id?: string }>;
