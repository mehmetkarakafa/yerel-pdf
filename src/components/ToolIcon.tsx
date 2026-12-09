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
}

export function ToolIcon({ name, className = 'w-5 h-5' }: ToolIconProps) {
  switch (name) {
    case 'Combine':
      return <Combine className={className} />
    case 'Scissors':
      return <Scissors className={className} />
    case 'LayoutGrid':
      return <LayoutGrid className={className} />
    case 'Minimize2':
      return <Minimize2 className={className} />
    case 'ImagePlus':
      return <ImagePlus className={className} />
    case 'Images':
      return <Images className={className} />
    case 'IdCard':
      return <IdCard className={className} />
    case 'Hash':
      return <Hash className={className} />
    case 'Stamp':
      return <Stamp className={className} />
    case 'Crop':
      return <Crop className={className} />
    case 'ShieldCheck':
      return <ShieldCheck className={className} />
    case 'FileCode2':
      return <FileCode2 className={className} />
    case 'Lock':
      return <Lock className={className} />
    case 'Unlock':
      return <Unlock className={className} />
    case 'PenTool':
      return <PenTool className={className} />
    case 'EyeOff':
      return <EyeOff className={className} />
    case 'Edit3':
      return <Edit3 className={className} />
    case 'GitCompareArrows':
      return <GitCompareArrows className={className} />
    case 'BookOpen':
      return <BookOpen className={className} />
    case 'ScanText':
      return <ScanText className={className} />
    case 'Workflow':
      return <Workflow className={className} />
    case 'Wrench':
      return <Wrench className={className} />
    case 'FileType2':
      return <FileType2 className={className} />
    case 'Table2':
      return <Table2 className={className} />
    case 'Globe':
      return <Globe className={className} />
    case 'ClipboardEdit':
      return <ClipboardEdit className={className} />
    case 'FileText':
      return <FileText className={className} />
    case 'ImageDown':
      return <ImageDown className={className} />
    case 'Camera':
      return <Camera className={className} />
    case 'Archive':
      return <Archive className={className} />
    case 'Languages':
      return <Languages className={className} />
  }
}
