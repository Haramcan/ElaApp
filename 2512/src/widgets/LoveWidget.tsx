// Web / iOS fallback – the widget only exists on Android in this app.
import type { LoveWidgetProps } from './types';

const LoveWidget = {
  updateSnapshot(_props: LoveWidgetProps) {},
  reload() {},
};

export default LoveWidget;
