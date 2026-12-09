import type { ToolDef } from '../config/tools'

export interface ToolProps {
  tool: ToolDef
  onBack: () => void
}
