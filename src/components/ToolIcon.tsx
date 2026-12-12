import {
  Combine,
  Scissors,
  LayoutGrid,
  Minimize2,
  ImagePlus,
  Images,
  IdCard,
  Hash,
  Stamp,
  Crop,
  ShieldCheck,
  FileCode2,
  Lock,
  Unlock,
  PenTool,
  EyeOff,
  Edit3,
  GitCompareArrows,
  BookOpen,
  ScanText,
  Workflow,
  Wrench,
  FileType2,
  Table2,
  Globe,
  ClipboardEdit,
  FileText,
  ImageDown,
  Camera,
  Archive,
  Languages,
} from 'lucide-react'
import type { ToolDef } from '../config/tools'

interface ToolIconProps {
  name: ToolDef['iconName']
  className?: string
  strokeWidth?: number
}

export function ToolIcon({ name, className = 'w-[18px] h-[18px]', strokeWidth = 1.5 }: ToolIconProps) {
  switch (name) {
    case 'Combine':
      return <Combine className={className} strokeWidth={strokeWidth} />
    case 'Scissors':
      return <Scissors className={className} strokeWidth={strokeWidth} />
    case 'LayoutGrid':
      return <LayoutGrid className={className} strokeWidth={strokeWidth} />
    case 'Minimize2':
      return <Minimize2 className={className} strokeWidth={strokeWidth} />
    case 'ImagePlus':
      return <ImagePlus className={className} strokeWidth={strokeWidth} />
    case 'Images':
      return <Images className={className} strokeWidth={strokeWidth} />
    case 'IdCard':
      return <IdCard className={className} strokeWidth={strokeWidth} />
    case 'Hash':
      return <Hash className={className} strokeWidth={strokeWidth} />
    case 'Stamp':
      return <Stamp className={className} strokeWidth={strokeWidth} />
    case 'Crop':
      return <Crop className={className} strokeWidth={strokeWidth} />
    case 'ShieldCheck':
      return <ShieldCheck className={className} strokeWidth={strokeWidth} />
    case 'FileCode2':
      return <FileCode2 className={className} strokeWidth={strokeWidth} />
    case 'Lock':
      return <Lock className={className} strokeWidth={strokeWidth} />
    case 'Unlock':
      return <Unlock className={className} strokeWidth={strokeWidth} />
    case 'PenTool':
      return <PenTool className={className} strokeWidth={strokeWidth} />
    case 'EyeOff':
      return <EyeOff className={className} strokeWidth={strokeWidth} />
    case 'Edit3':
      return <Edit3 className={className} strokeWidth={strokeWidth} />
    case 'GitCompareArrows':
      return <GitCompareArrows className={className} strokeWidth={strokeWidth} />
    case 'BookOpen':
      return <BookOpen className={className} strokeWidth={strokeWidth} />
    case 'ScanText':
      return <ScanText className={className} strokeWidth={strokeWidth} />
    case 'Workflow':
      return <Workflow className={className} strokeWidth={strokeWidth} />
    case 'Wrench':
      return <Wrench className={className} strokeWidth={strokeWidth} />
    case 'FileType2':
      return <FileType2 className={className} strokeWidth={strokeWidth} />
    case 'Table2':
      return <Table2 className={className} strokeWidth={strokeWidth} />
    case 'Globe':
      return <Globe className={className} strokeWidth={strokeWidth} />
    case 'ClipboardEdit':
      return <ClipboardEdit className={className} strokeWidth={strokeWidth} />
    case 'FileText':
      return <FileText className={className} strokeWidth={strokeWidth} />
    case 'ImageDown':
      return <ImageDown className={className} strokeWidth={strokeWidth} />
    case 'Camera':
      return <Camera className={className} strokeWidth={strokeWidth} />
    case 'Archive':
      return <Archive className={className} strokeWidth={strokeWidth} />
    case 'Languages':
      return <Languages className={className} strokeWidth={strokeWidth} />
  }
}
