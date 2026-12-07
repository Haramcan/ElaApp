/** everything is pre-formatted in the app – widgets run in an isolated runtime */
export interface LoveWidgetProps {
  /** e.g. "347" */
  days: string;
  /** e.g. "Tage zusammen" */
  label: string;
  /** e.g. "Weihnachtsmarkt · 5. Dez. 2025" */
  caption: string;
  /** file uri inside widgetsDirectory, or "" */
  photo: string;
  accent: string;
}
