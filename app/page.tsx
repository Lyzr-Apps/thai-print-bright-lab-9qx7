'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import {
  FiUpload, FiEdit3, FiShare2, FiArrowRight, FiArrowLeft,
  FiImage, FiMusic, FiCopy, FiX, FiCheck, FiZap,
  FiPlay, FiPause, FiChevronLeft, FiChevronRight, FiCalendar,
  FiLink, FiClock, FiHeart
} from 'react-icons/fi'
import { format } from 'date-fns'

// ──────────────────────────────────────────────
// Constants
// ──────────────────────────────────────────────

const AGENT_ID = '69995d0c746ef9435cac7dc3'
const MAX_PHOTOS = 20
const MAX_VIDEOS = 5
const SLIDE_INTERVAL = 5000

const OCCASIONS = ['Anniversary', 'Birthday', "Valentine's Day", 'Custom'] as const

const MUSIC_TRACKS = [
  { id: 'romantic-piano', name: 'Romantic Piano', desc: 'Gentle piano melodies' },
  { id: 'acoustic-love', name: 'Acoustic Love', desc: 'Warm acoustic guitar' },
  { id: 'string-quartet', name: 'String Quartet', desc: 'Elegant classical strings' },
  { id: 'soft-jazz', name: 'Soft Jazz', desc: 'Smooth jazz vibes' },
  { id: 'ocean-waves', name: 'Ocean Waves', desc: 'Calming nature sounds' },
]

const WIZARD_STEPS = ['Details', 'Media', 'Captions', 'Music', 'Sharing', 'Final'] as const
type WizardStepName = 'details' | 'media' | 'captions' | 'music' | 'sharing' | 'final'
const WIZARD_STEP_KEYS: WizardStepName[] = ['details', 'media', 'captions', 'music', 'sharing', 'final']

// ──────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────

type AppView = 'landing' | 'wizard' | 'preview'

interface SlideItem {
  id: string
  type: 'photo' | 'video'
  file: File
  preview: string
  caption: string
}

interface SlideshowData {
  recipientName: string
  occasion: string
  customOccasion: string
  surpriseDate: Date | null
  slides: SlideItem[]
  openingMessage: string
  closingMessage: string
  selectedMusic: string
  customMusicFile: File | null
  sharingMode: 'immediate' | 'countdown'
  relationshipContext: string
}

// ──────────────────────────────────────────────
// Sample Data
// ──────────────────────────────────────────────

function getSampleData(): SlideshowData {
  return {
    recipientName: 'Sarah',
    occasion: 'Anniversary',
    customOccasion: '',
    surpriseDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    slides: [],
    openingMessage: 'My dearest Sarah, every moment with you has been a beautiful chapter in our story...',
    closingMessage: 'Here is to many more adventures together. I love you more than words can say.',
    selectedMusic: 'romantic-piano',
    customMusicFile: null,
    sharingMode: 'countdown',
    relationshipContext: 'We have been together for 5 wonderful years. We love hiking, cooking together, and traveling to new places.',
  }
}

// ──────────────────────────────────────────────
// Utility: generate random ID
// ──────────────────────────────────────────────

function generateId(): string {
  return Math.random().toString(36).substring(2, 10)
}

// ──────────────────────────────────────────────
// Markdown renderer
// ──────────────────────────────────────────────

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ──────────────────────────────────────────────
// ErrorBoundary
// ──────────────────────────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ──────────────────────────────────────────────
// Floating Hearts (Landing page decoration)
// ──────────────────────────────────────────────

function FloatingHearts() {
  const [hearts, setHearts] = useState<Array<{ id: number; left: number; delay: number; size: number; duration: number }>>([])

  useEffect(() => {
    const h = Array.from({ length: 12 }, (_, i) => ({
      id: i,
      left: Math.floor(5 + (i * 8) % 90),
      delay: Math.floor(i * 0.7 * 10) / 10,
      size: Math.floor(10 + (i * 3) % 16),
      duration: Math.floor(60 + (i * 5) % 40) / 10,
    }))
    setHearts(h)
  }, [])

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      {hearts.map((h) => (
        <div
          key={h.id}
          className="absolute"
          style={{
            left: `${h.left}%`,
            bottom: '-20px',
            width: `${h.size}px`,
            height: `${h.size}px`,
            animation: `floatUp ${h.duration}s ease-in-out ${h.delay}s infinite`,
            color: 'hsl(346 77% 50%)',
          }}
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-full h-full opacity-20">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </div>
      ))}
    </div>
  )
}

// ──────────────────────────────────────────────
// Landing Page
// ──────────────────────────────────────────────

function LandingView({ onStart }: { onStart: () => void }) {
  return (
    <div className="min-h-screen relative flex flex-col">
      <FloatingHearts />

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 py-4 md:px-12">
        <div className="flex items-center gap-2">
          <FiHeart className="w-5 h-5 text-primary" />
          <span className="font-serif text-2xl font-bold tracking-tight text-foreground">OurStory</span>
        </div>
      </header>

      {/* Hero */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 text-center pb-16">
        <div className="max-w-2xl mx-auto space-y-6">
          <h1 className="font-serif text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-foreground leading-tight">
            Create a Surprise They&apos;ll Never Forget
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground font-sans leading-relaxed max-w-lg mx-auto">
            Beautiful slideshows for your most special moments
          </p>
          <Button
            onClick={onStart}
            size="lg"
            className="text-base px-8 py-6 gap-2 shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all duration-300 hover:scale-105"
          >
            Create Your Surprise <FiArrowRight className="w-5 h-5" />
          </Button>
        </div>
      </main>

      {/* How It Works */}
      <section className="relative z-10 px-4 pb-20">
        <h2 className="font-serif text-2xl md:text-3xl font-bold text-center mb-10 tracking-tight">How It Works</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          {[
            { Icon: FiUpload, title: 'Upload Your Memories', desc: 'Add up to 20 photos and 5 videos' },
            { Icon: FiEdit3, title: 'Customize & Personalize', desc: 'Add captions, music, and AI-generated messages' },
            { Icon: FiShare2, title: 'Share the Surprise', desc: 'Generate a unique link or QR code' },
          ].map((item, idx) => (
            <div key={idx} className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-[0.875rem] p-8 text-center transition-all duration-300 hover:shadow-lg hover:scale-[1.02]">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-5">
                <item.Icon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-serif text-lg font-semibold mb-2 tracking-tight">{item.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

// ──────────────────────────────────────────────
// Wizard Progress Indicator
// ──────────────────────────────────────────────

function WizardProgress({ currentStep, completedSteps }: { currentStep: number; completedSteps: Set<number> }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {WIZARD_STEPS.map((step, idx) => {
        const isActive = idx === currentStep
        const isCompleted = completedSteps.has(idx)
        return (
          <div key={idx} className="flex items-center gap-2">
            <div className="flex flex-col items-center gap-1">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all duration-300 ${isActive ? 'bg-primary text-primary-foreground scale-110 shadow-md shadow-primary/30' : isCompleted ? 'bg-primary/80 text-primary-foreground' : 'bg-secondary text-muted-foreground'}`}>
                {isCompleted && !isActive ? <FiCheck className="w-4 h-4" /> : idx + 1}
              </div>
              <span className={`text-[10px] font-medium hidden md:block ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>{step}</span>
            </div>
            {idx < WIZARD_STEPS.length - 1 && (
              <div className={`w-6 md:w-10 h-0.5 rounded-full mb-4 md:mb-3 ${isCompleted ? 'bg-primary/60' : 'bg-border'}`} />
            )}
          </div>
        )
      })}
    </div>
  )
}

// ──────────────────────────────────────────────
// Step 1: Details
// ──────────────────────────────────────────────

function StepDetails({
  data, setData
}: {
  data: SlideshowData
  setData: React.Dispatch<React.SetStateAction<SlideshowData>>
}) {
  const [calendarOpen, setCalendarOpen] = useState(false)

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="recipient" className="font-medium">Who is this surprise for? *</Label>
        <Input
          id="recipient"
          placeholder="Enter their name"
          value={data.recipientName}
          onChange={(e) => setData(prev => ({ ...prev, recipientName: e.target.value }))}
          className="bg-white/50"
        />
      </div>

      <div className="space-y-2">
        <Label className="font-medium">Occasion *</Label>
        <div className="flex flex-wrap gap-2">
          {OCCASIONS.map((occ) => (
            <button
              key={occ}
              onClick={() => setData(prev => ({ ...prev, occasion: occ, customOccasion: occ === 'Custom' ? prev.customOccasion : '' }))}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${data.occasion === occ ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20' : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'}`}
            >
              {occ}
            </button>
          ))}
        </div>
        {data.occasion === 'Custom' && (
          <Input
            placeholder="Describe the occasion"
            value={data.customOccasion}
            onChange={(e) => setData(prev => ({ ...prev, customOccasion: e.target.value }))}
            className="mt-2 bg-white/50"
          />
        )}
      </div>

      <div className="space-y-2">
        <Label className="font-medium">Surprise Date *</Label>
        <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="w-full justify-start text-left font-normal bg-white/50">
              <FiCalendar className="mr-2 h-4 w-4 text-muted-foreground" />
              {data.surpriseDate ? format(data.surpriseDate, 'PPP') : 'Pick a date'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={data.surpriseDate ?? undefined}
              onSelect={(day) => {
                setData(prev => ({ ...prev, surpriseDate: day ?? null }))
                setCalendarOpen(false)
              }}
            />
          </PopoverContent>
        </Popover>
      </div>

      <div className="space-y-2">
        <Label htmlFor="context" className="font-medium">Tell us about your relationship (optional)</Label>
        <Textarea
          id="context"
          placeholder="Helps the AI generate better messages... e.g., how long you've been together, shared memories, inside jokes"
          value={data.relationshipContext}
          onChange={(e) => setData(prev => ({ ...prev, relationshipContext: e.target.value }))}
          rows={4}
          className="bg-white/50"
        />
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────
// Step 2: Media Upload
// ──────────────────────────────────────────────

function StepMedia({
  data, setData
}: {
  data: SlideshowData
  setData: React.Dispatch<React.SetStateAction<SlideshowData>>
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [mediaError, setMediaError] = useState('')

  const photoCount = data.slides.filter(s => s.type === 'photo').length
  const videoCount = data.slides.filter(s => s.type === 'video').length

  const handleFiles = useCallback((files: FileList | null) => {
    if (!files) return
    setMediaError('')
    const newSlides: SlideItem[] = []
    let currentPhotos = data.slides.filter(s => s.type === 'photo').length
    let currentVideos = data.slides.filter(s => s.type === 'video').length

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (!file) continue
      const isImage = file.type.startsWith('image/')
      const isVideo = file.type === 'video/mp4'

      if (!isImage && !isVideo) {
        setMediaError(`"${file.name}" is not a supported format. Use JPG, PNG, or MP4.`)
        continue
      }

      if (isImage && currentPhotos >= MAX_PHOTOS) {
        setMediaError(`Photo limit reached (${MAX_PHOTOS} max). Some files were not added.`)
        continue
      }

      if (isVideo && currentVideos >= MAX_VIDEOS) {
        setMediaError(`Video limit reached (${MAX_VIDEOS} max). Some files were not added.`)
        continue
      }

      if (isImage) currentPhotos++
      if (isVideo) currentVideos++

      newSlides.push({
        id: generateId(),
        type: isImage ? 'photo' : 'video',
        file,
        preview: URL.createObjectURL(file),
        caption: '',
      })
    }

    if (newSlides.length > 0) {
      setData(prev => ({ ...prev, slides: [...prev.slides, ...newSlides] }))
    }
  }, [data.slides, setData])

  const removeSlide = useCallback((id: string) => {
    setData(prev => {
      const slide = prev.slides.find(s => s.id === id)
      if (slide) URL.revokeObjectURL(slide.preview)
      return { ...prev, slides: prev.slides.filter(s => s.id !== id) }
    })
  }, [setData])

  return (
    <div className="space-y-6">
      <div className="flex gap-3 flex-wrap">
        <Badge variant="secondary" className="text-sm px-3 py-1">
          <FiImage className="w-3.5 h-3.5 mr-1.5" /> {photoCount}/{MAX_PHOTOS} photos
        </Badge>
        <Badge variant="secondary" className="text-sm px-3 py-1">
          <FiPlay className="w-3.5 h-3.5 mr-1.5" /> {videoCount}/{MAX_VIDEOS} videos
        </Badge>
      </div>

      {/* Drop zone */}
      <div
        className={`relative border-2 border-dashed rounded-[0.875rem] p-10 text-center cursor-pointer transition-all duration-300 ${dragOver ? 'border-primary bg-primary/5 scale-[1.01]' : 'border-border bg-white/40 hover:border-primary/50 hover:bg-white/60'}`}
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files) }}
      >
        <FiImage className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
        <p className="font-medium text-foreground">Drag photos & videos here, or click to browse</p>
        <p className="text-xs text-muted-foreground mt-1">JPG, PNG (max 20) and MP4 (max 5)</p>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          multiple
          accept="image/jpeg,image/png,video/mp4"
          onChange={(e) => { handleFiles(e.target.files); if (e.target) e.target.value = '' }}
        />
      </div>

      {mediaError && (
        <p className="text-sm text-destructive">{mediaError}</p>
      )}

      {/* Thumbnails grid */}
      {data.slides.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {data.slides.map((slide, idx) => (
            <div key={slide.id} className="relative group rounded-[0.875rem] overflow-hidden border border-border bg-white/50 aspect-square">
              {slide.type === 'photo' ? (
                <img src={slide.preview} alt={`Slide ${idx + 1}`} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-muted flex items-center justify-center relative">
                  <video src={slide.preview} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                    <FiPlay className="w-8 h-8 text-white" />
                  </div>
                </div>
              )}
              <div className="absolute top-2 left-2">
                <Badge className="text-[10px] px-1.5 py-0.5 bg-black/50 text-white border-0">{idx + 1}</Badge>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); removeSlide(slide.id) }}
                className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/50 hover:bg-destructive text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <FiX className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ──────────────────────────────────────────────
// Step 3: Captions & Messages
// ──────────────────────────────────────────────

function StepCaptions({
  data, setData, onAgentActive
}: {
  data: SlideshowData
  setData: React.Dispatch<React.SetStateAction<SlideshowData>>
  onAgentActive: (active: boolean) => void
}) {
  const [aiLoading, setAiLoading] = useState(false)
  const [aiStatus, setAiStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const generateWithAI = async () => {
    if (data.slides.length === 0) {
      setAiStatus({ type: 'error', message: 'Please add some photos or videos first before generating captions.' })
      return
    }

    setAiLoading(true)
    setAiStatus(null)
    onAgentActive(true)

    const occasionText = data.occasion === 'Custom' ? data.customOccasion : data.occasion
    const message = `Generate personalized captions for a ${occasionText} slideshow for ${data.recipientName}. Number of slides: ${data.slides.length}. Relationship context: ${data.relationshipContext || 'Not provided'}. Please create a unique caption for each slide and opening/closing messages.`

    try {
      const result = await callAIAgent(message, AGENT_ID)

      if (result.success) {
        let parsed = result?.response?.result
        if (typeof parsed === 'string') {
          try { parsed = JSON.parse(parsed) } catch { /* keep as is */ }
        }

        const captions = Array.isArray(parsed?.captions) ? parsed.captions : []
        const openingMessage = parsed?.opening_message ?? ''
        const closingMessage = parsed?.closing_message ?? ''

        setData(prev => {
          const updatedSlides = prev.slides.map((slide, idx) => {
            const captionObj = captions.find((c: { slide_number?: number; caption?: string }) => c?.slide_number === idx + 1) || captions[idx]
            return {
              ...slide,
              caption: captionObj?.caption ?? slide.caption,
            }
          })
          return {
            ...prev,
            slides: updatedSlides,
            openingMessage: openingMessage || prev.openingMessage,
            closingMessage: closingMessage || prev.closingMessage,
          }
        })

        setAiStatus({ type: 'success', message: 'AI suggestions applied! Feel free to edit any caption.' })
      } else {
        setAiStatus({ type: 'error', message: "Couldn't generate captions. Please try again or write your own." })
      }
    } catch {
      setAiStatus({ type: 'error', message: "Couldn't generate captions. Please try again or write your own." })
    } finally {
      setAiLoading(false)
      onAgentActive(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-serif font-semibold text-lg tracking-tight">Captions & Messages</h3>
          <p className="text-sm text-muted-foreground">Personalize each slide or let AI help</p>
        </div>
        <Button
          onClick={generateWithAI}
          disabled={aiLoading || data.slides.length === 0}
          className="gap-2 shadow-md shadow-primary/15 hover:shadow-lg transition-all"
        >
          {aiLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <FiZap className="w-4 h-4" /> Generate with AI
            </>
          )}
        </Button>
      </div>

      {aiStatus && (
        <div className={`p-3 rounded-[0.875rem] text-sm flex items-center gap-2 ${aiStatus.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-destructive/10 text-destructive border border-destructive/20'}`}>
          {aiStatus.type === 'success' ? <FiCheck className="w-4 h-4 flex-shrink-0" /> : <FiX className="w-4 h-4 flex-shrink-0" />}
          {aiStatus.message}
        </div>
      )}

      {aiLoading && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          Caption & Message Agent is working...
        </div>
      )}

      {/* Opening Message */}
      <div className="space-y-2">
        <Label className="font-medium">Opening Message</Label>
        {aiLoading ? (
          <Skeleton className="h-20 w-full rounded-[0.875rem]" />
        ) : (
          <Textarea
            placeholder="A warm welcome message for the slideshow..."
            value={data.openingMessage}
            onChange={(e) => setData(prev => ({ ...prev, openingMessage: e.target.value }))}
            rows={3}
            className="bg-white/50"
          />
        )}
      </div>

      {/* Slide Captions */}
      {data.slides.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <FiImage className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">Add photos or videos in the Media step to create captions</p>
        </div>
      ) : (
        <ScrollArea className="max-h-[400px]">
          <div className="space-y-4 pr-3">
            {data.slides.map((slide, idx) => (
              <div key={slide.id} className="flex gap-3 items-start">
                <div className="w-16 h-16 rounded-lg overflow-hidden border border-border flex-shrink-0">
                  {slide.type === 'photo' ? (
                    <img src={slide.preview} alt={`Slide ${idx + 1}`} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <FiPlay className="w-4 h-4 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="flex-1 space-y-1">
                  <Label className="text-xs text-muted-foreground">Slide {idx + 1}</Label>
                  {aiLoading ? (
                    <Skeleton className="h-10 w-full rounded-lg" />
                  ) : (
                    <Textarea
                      placeholder={`Caption for slide ${idx + 1}...`}
                      value={slide.caption}
                      onChange={(e) => setData(prev => ({
                        ...prev,
                        slides: prev.slides.map((s, i) => i === idx ? { ...s, caption: e.target.value } : s)
                      }))}
                      rows={2}
                      className="bg-white/50 text-sm"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      )}

      {/* Closing Message */}
      <div className="space-y-2">
        <Label className="font-medium">Closing Message</Label>
        {aiLoading ? (
          <Skeleton className="h-20 w-full rounded-[0.875rem]" />
        ) : (
          <Textarea
            placeholder="A heartfelt closing message..."
            value={data.closingMessage}
            onChange={(e) => setData(prev => ({ ...prev, closingMessage: e.target.value }))}
            rows={3}
            className="bg-white/50"
          />
        )}
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────
// Step 4: Music Selection
// ──────────────────────────────────────────────

function StepMusic({
  data, setData
}: {
  data: SlideshowData
  setData: React.Dispatch<React.SetStateAction<SlideshowData>>
}) {
  const customFileRef = useRef<HTMLInputElement>(null)

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-serif font-semibold text-lg tracking-tight">Choose Background Music</h3>
        <p className="text-sm text-muted-foreground mt-1">Select a track to set the mood</p>
      </div>

      <div className="space-y-3">
        {MUSIC_TRACKS.map((track) => {
          const isSelected = data.selectedMusic === track.id
          return (
            <button
              key={track.id}
              onClick={() => setData(prev => ({ ...prev, selectedMusic: track.id, customMusicFile: null }))}
              className={`w-full text-left p-4 rounded-[0.875rem] border transition-all duration-200 flex items-center gap-4 ${isSelected ? 'border-primary bg-primary/5 shadow-md shadow-primary/10' : 'border-border bg-white/50 hover:border-primary/30 hover:bg-white/70'}`}
            >
              <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'}`}>
                <FiMusic className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm">{track.name}</p>
                <p className="text-xs text-muted-foreground">{track.desc}</p>
              </div>
              {isSelected && <FiCheck className="w-5 h-5 text-primary flex-shrink-0" />}
            </button>
          )
        })}
      </div>

      <Separator className="my-4" />

      <div>
        <Button
          variant="outline"
          onClick={() => customFileRef.current?.click()}
          className="gap-2"
        >
          <FiUpload className="w-4 h-4" /> Upload Custom Track
        </Button>
        <input
          ref={customFileRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) {
              setData(prev => ({ ...prev, selectedMusic: 'custom', customMusicFile: file }))
            }
          }}
        />
        {data.selectedMusic === 'custom' && data.customMusicFile && (
          <p className="text-sm text-muted-foreground mt-2 flex items-center gap-2">
            <FiMusic className="w-3.5 h-3.5" /> {data.customMusicFile.name}
          </p>
        )}
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────
// Step 5: Sharing Settings
// ──────────────────────────────────────────────

function StepSharing({
  data, setData
}: {
  data: SlideshowData
  setData: React.Dispatch<React.SetStateAction<SlideshowData>>
}) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-serif font-semibold text-lg tracking-tight">Sharing Settings</h3>
        <p className="text-sm text-muted-foreground mt-1">Choose how {data.recipientName || 'they'} will experience the surprise</p>
      </div>

      <div className="space-y-4">
        <button
          onClick={() => setData(prev => ({ ...prev, sharingMode: 'immediate' }))}
          className={`w-full text-left p-5 rounded-[0.875rem] border transition-all duration-200 ${data.sharingMode === 'immediate' ? 'border-primary bg-primary/5 shadow-md shadow-primary/10' : 'border-border bg-white/50 hover:border-primary/30'}`}
        >
          <div className="flex items-center gap-3">
            <FiPlay className="w-5 h-5 text-primary flex-shrink-0" />
            <div>
              <p className="font-medium">Play Immediately</p>
              <p className="text-sm text-muted-foreground mt-0.5">The slideshow begins as soon as the link is opened</p>
            </div>
          </div>
        </button>

        <button
          onClick={() => setData(prev => ({ ...prev, sharingMode: 'countdown' }))}
          className={`w-full text-left p-5 rounded-[0.875rem] border transition-all duration-200 ${data.sharingMode === 'countdown' ? 'border-primary bg-primary/5 shadow-md shadow-primary/10' : 'border-border bg-white/50 hover:border-primary/30'}`}
        >
          <div className="flex items-center gap-3">
            <FiClock className="w-5 h-5 text-primary flex-shrink-0" />
            <div>
              <p className="font-medium">Countdown Mode</p>
              <p className="text-sm text-muted-foreground mt-0.5">Shows a countdown timer until the surprise date, then reveals</p>
            </div>
          </div>
        </button>
      </div>

      {data.sharingMode === 'countdown' && data.surpriseDate && (
        <div className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-[0.875rem] p-6 text-center">
          <p className="text-sm text-muted-foreground mb-2">Recipient will see</p>
          <p className="font-serif text-xl font-bold text-foreground mb-1">A surprise is coming...</p>
          <p className="text-primary font-medium">{format(data.surpriseDate, 'MMMM d, yyyy')}</p>
          <div className="flex justify-center gap-4 mt-4">
            {['Days', 'Hours', 'Min', 'Sec'].map((label) => (
              <div key={label} className="text-center">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center font-serif font-bold text-lg text-primary">
                  --
                </div>
                <span className="text-[10px] text-muted-foreground mt-1 block">{label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ──────────────────────────────────────────────
// Step 6: Final / Preview & Share
// ──────────────────────────────────────────────

function StepFinal({
  data,
  onPreview,
}: {
  data: SlideshowData
  onPreview: () => void
}) {
  const [generatedLink, setGeneratedLink] = useState('')
  const [linkCopied, setLinkCopied] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [genProgress, setGenProgress] = useState(0)

  const generateLink = async () => {
    setGenerating(true)
    setGenProgress(0)
    const interval = setInterval(() => {
      setGenProgress(prev => Math.min(prev + 20, 95))
    }, 300)
    await new Promise(r => setTimeout(r, 2000))
    clearInterval(interval)
    setGenProgress(100)
    const id = generateId() + generateId()
    setGeneratedLink(`ourstory.app/s/${id}`)
    setGenerating(false)
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://${generatedLink}`)
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2500)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = `https://${generatedLink}`
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2500)
    }
  }

  const selectedTrackName = data.selectedMusic === 'custom'
    ? (data.customMusicFile?.name ?? 'Custom Track')
    : (MUSIC_TRACKS.find(t => t.id === data.selectedMusic)?.name ?? 'None')

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="font-serif font-semibold text-xl tracking-tight">Your slideshow is ready!</h3>
        <p className="text-sm text-muted-foreground mt-1">Preview it or generate a shareable link</p>
      </div>

      {/* Summary */}
      <div className="backdrop-blur-[16px] bg-white/60 border border-white/[0.18] shadow-sm rounded-[0.875rem] p-5 space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">For</span>
          <span className="font-medium">{data.recipientName || 'Not set'}</span>
        </div>
        <Separator className="bg-border/50" />
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Occasion</span>
          <span className="font-medium">{data.occasion === 'Custom' ? data.customOccasion || 'Custom' : data.occasion}</span>
        </div>
        <Separator className="bg-border/50" />
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Slides</span>
          <span className="font-medium">{data.slides.length}</span>
        </div>
        <Separator className="bg-border/50" />
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Music</span>
          <span className="font-medium">{selectedTrackName}</span>
        </div>
        <Separator className="bg-border/50" />
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Mode</span>
          <span className="font-medium">{data.sharingMode === 'immediate' ? 'Play Immediately' : 'Countdown'}</span>
        </div>
        {data.surpriseDate && (
          <>
            <Separator className="bg-border/50" />
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Date</span>
              <span className="font-medium">{format(data.surpriseDate, 'PPP')}</span>
            </div>
          </>
        )}
      </div>

      {/* Preview Button */}
      <Button onClick={onPreview} variant="outline" className="w-full gap-2 py-5 text-base border-primary/30 hover:bg-primary/5">
        <FiPlay className="w-4 h-4" /> Preview Slideshow
      </Button>

      <Separator />

      {/* Generate Link */}
      {!generatedLink ? (
        <div>
          <Button onClick={generateLink} disabled={generating} className="w-full gap-2 py-5 text-base shadow-md shadow-primary/20">
            {generating ? (
              <>
                <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                Generating Link...
              </>
            ) : (
              <>
                <FiLink className="w-4 h-4" /> Generate Shareable Link
              </>
            )}
          </Button>
          {generating && (
            <Progress value={genProgress} className="mt-3 h-1.5" />
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2 p-3 rounded-[0.875rem] bg-white/60 border border-border">
            <FiLink className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <span className="text-sm font-mono flex-1 truncate">{generatedLink}</span>
            <Button variant="ghost" size="sm" onClick={copyLink} className="gap-1.5 flex-shrink-0">
              {linkCopied ? <><FiCheck className="w-3.5 h-3.5 text-green-600" /> Copied</> : <><FiCopy className="w-3.5 h-3.5" /> Copy</>}
            </Button>
          </div>

          {linkCopied && (
            <p className="text-sm text-green-600 flex items-center gap-1.5">
              <FiCheck className="w-4 h-4" /> Link copied to clipboard!
            </p>
          )}

          {/* QR Code Placeholder */}
          <div className="text-center space-y-3">
            <p className="text-sm text-muted-foreground">Or scan the QR code</p>
            <div className="w-40 h-40 mx-auto bg-white rounded-xl border border-border p-3 flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-full h-full text-foreground">
                <rect x="5" y="5" width="25" height="25" fill="currentColor" />
                <rect x="10" y="10" width="15" height="15" fill="white" />
                <rect x="13" y="13" width="9" height="9" fill="currentColor" />
                <rect x="70" y="5" width="25" height="25" fill="currentColor" />
                <rect x="75" y="10" width="15" height="15" fill="white" />
                <rect x="78" y="13" width="9" height="9" fill="currentColor" />
                <rect x="5" y="70" width="25" height="25" fill="currentColor" />
                <rect x="10" y="75" width="15" height="15" fill="white" />
                <rect x="13" y="78" width="9" height="9" fill="currentColor" />
                <rect x="35" y="5" width="5" height="5" fill="currentColor" />
                <rect x="45" y="5" width="5" height="5" fill="currentColor" />
                <rect x="55" y="5" width="5" height="5" fill="currentColor" />
                <rect x="35" y="15" width="5" height="5" fill="currentColor" />
                <rect x="50" y="15" width="5" height="5" fill="currentColor" />
                <rect x="60" y="15" width="5" height="5" fill="currentColor" />
                <rect x="35" y="25" width="5" height="5" fill="currentColor" />
                <rect x="45" y="25" width="5" height="5" fill="currentColor" />
                <rect x="5" y="35" width="5" height="5" fill="currentColor" />
                <rect x="15" y="35" width="5" height="5" fill="currentColor" />
                <rect x="25" y="35" width="5" height="5" fill="currentColor" />
                <rect x="35" y="35" width="5" height="5" fill="currentColor" />
                <rect x="45" y="40" width="5" height="5" fill="currentColor" />
                <rect x="55" y="35" width="5" height="5" fill="currentColor" />
                <rect x="65" y="35" width="5" height="5" fill="currentColor" />
                <rect x="75" y="35" width="5" height="5" fill="currentColor" />
                <rect x="85" y="35" width="5" height="5" fill="currentColor" />
                <rect x="5" y="45" width="5" height="5" fill="currentColor" />
                <rect x="20" y="45" width="5" height="5" fill="currentColor" />
                <rect x="40" y="45" width="5" height="5" fill="currentColor" />
                <rect x="55" y="45" width="5" height="5" fill="currentColor" />
                <rect x="70" y="45" width="5" height="5" fill="currentColor" />
                <rect x="85" y="45" width="5" height="5" fill="currentColor" />
                <rect x="5" y="55" width="5" height="5" fill="currentColor" />
                <rect x="15" y="55" width="5" height="5" fill="currentColor" />
                <rect x="30" y="55" width="5" height="5" fill="currentColor" />
                <rect x="45" y="55" width="5" height="5" fill="currentColor" />
                <rect x="60" y="55" width="5" height="5" fill="currentColor" />
                <rect x="80" y="55" width="5" height="5" fill="currentColor" />
                <rect x="35" y="65" width="5" height="5" fill="currentColor" />
                <rect x="50" y="65" width="5" height="5" fill="currentColor" />
                <rect x="60" y="65" width="5" height="5" fill="currentColor" />
                <rect x="75" y="70" width="5" height="5" fill="currentColor" />
                <rect x="85" y="70" width="5" height="5" fill="currentColor" />
                <rect x="35" y="75" width="5" height="5" fill="currentColor" />
                <rect x="50" y="75" width="5" height="5" fill="currentColor" />
                <rect x="65" y="80" width="5" height="5" fill="currentColor" />
                <rect x="75" y="80" width="5" height="5" fill="currentColor" />
                <rect x="85" y="80" width="5" height="5" fill="currentColor" />
                <rect x="35" y="85" width="5" height="5" fill="currentColor" />
                <rect x="45" y="90" width="5" height="5" fill="currentColor" />
                <rect x="60" y="90" width="5" height="5" fill="currentColor" />
                <rect x="70" y="90" width="5" height="5" fill="currentColor" />
                <rect x="90" y="90" width="5" height="5" fill="currentColor" />
              </svg>
            </div>
            <Button variant="outline" size="sm" className="gap-1.5">
              <FiArrowRight className="w-3.5 h-3.5" /> Download QR Code
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// ──────────────────────────────────────────────
// Preview / Slideshow Playback
// ──────────────────────────────────────────────

function PreviewOverlay({
  data,
  onClose,
}: {
  data: SlideshowData
  onClose: () => void
}) {
  type SlideType = 'opening' | 'slide' | 'closing'
  const totalSlides = data.slides.length
  const totalViews = totalSlides + 2

  const [currentIndex, setCurrentIndex] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [fadeClass, setFadeClass] = useState('opacity-100')
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const getCurrentType = (): SlideType => {
    if (currentIndex === 0) return 'opening'
    if (currentIndex === totalViews - 1) return 'closing'
    return 'slide'
  }

  const currentSlide = getCurrentType() === 'slide' && currentIndex - 1 >= 0 && currentIndex - 1 < data.slides.length ? data.slides[currentIndex - 1] : null

  const goTo = useCallback((idx: number) => {
    setFadeClass('opacity-0')
    setTimeout(() => {
      setCurrentIndex(idx)
      setFadeClass('opacity-100')
    }, 300)
  }, [])

  const goNext = useCallback(() => {
    if (currentIndex < totalViews - 1) goTo(currentIndex + 1)
  }, [currentIndex, totalViews, goTo])

  const goPrev = useCallback(() => {
    if (currentIndex > 0) goTo(currentIndex - 1)
  }, [currentIndex, goTo])

  useEffect(() => {
    if (playing) {
      timerRef.current = setInterval(() => {
        setCurrentIndex(prev => {
          if (prev < totalViews - 1) {
            setFadeClass('opacity-0')
            setTimeout(() => setFadeClass('opacity-100'), 300)
            return prev + 1
          }
          return prev
        })
      }, SLIDE_INTERVAL)
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [playing, totalViews])

  const selectedTrackName = data.selectedMusic === 'custom'
    ? (data.customMusicFile?.name ?? 'Custom Track')
    : (MUSIC_TRACKS.find(t => t.id === data.selectedMusic)?.name ?? '')

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      {/* Close button */}
      <button onClick={onClose} className="absolute top-4 right-4 z-50 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors">
        <FiX className="w-5 h-5" />
      </button>

      {/* Music indicator */}
      {selectedTrackName && (
        <div className="absolute top-4 left-4 z-50 flex items-center gap-2 text-white/60 text-xs bg-white/10 px-3 py-1.5 rounded-full">
          <FiMusic className="w-3 h-3" /> {selectedTrackName}
        </div>
      )}

      {/* Main content */}
      <div className={`flex-1 flex items-center justify-center transition-opacity duration-300 ${fadeClass}`}>
        {getCurrentType() === 'opening' && (
          <div className="text-center px-8 max-w-lg">
            <div className="mb-6">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-16 h-16 mx-auto text-primary/80 animate-pulse">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </div>
            <p className="text-white/50 text-sm uppercase tracking-widest mb-3">
              {data.occasion === 'Custom' ? data.customOccasion : data.occasion}
            </p>
            <h2 className="font-serif text-3xl md:text-4xl text-white font-bold mb-6">
              For {data.recipientName || 'You'}
            </h2>
            <p className="text-white/80 text-lg leading-relaxed font-serif">
              {data.openingMessage || 'This is your story...'}
            </p>
          </div>
        )}

        {getCurrentType() === 'slide' && currentSlide && (
          <div className="relative w-full h-full">
            {currentSlide.type === 'photo' ? (
              <img src={currentSlide.preview} alt="" className="w-full h-full object-contain" />
            ) : (
              <video src={currentSlide.preview} className="w-full h-full object-contain" autoPlay muted />
            )}
            {currentSlide.caption && (
              <div className="absolute bottom-20 left-0 right-0 text-center px-8">
                <div className="inline-block bg-black/60 backdrop-blur-md rounded-xl px-6 py-3 max-w-lg">
                  <p className="text-white text-base leading-relaxed">{currentSlide.caption}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {getCurrentType() === 'closing' && (
          <div className="text-center px-8 max-w-lg">
            <div className="mb-6">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-20 h-20 mx-auto text-primary animate-bounce">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </div>
            <p className="text-white/80 text-xl leading-relaxed font-serif">
              {data.closingMessage || 'Thank you for being part of my story.'}
            </p>
          </div>
        )}
      </div>

      {/* Navigation arrows */}
      {currentIndex > 0 && (
        <button onClick={goPrev} className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors">
          <FiChevronLeft className="w-6 h-6" />
        </button>
      )}
      {currentIndex < totalViews - 1 && (
        <button onClick={goNext} className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors">
          <FiChevronRight className="w-6 h-6" />
        </button>
      )}

      {/* Bottom controls */}
      <div className="absolute bottom-0 left-0 right-0 p-4 flex flex-col items-center gap-3">
        {/* Progress dots */}
        <div className="flex gap-1.5 flex-wrap justify-center">
          {Array.from({ length: totalViews }, (_, i) => (
            <button key={i} onClick={() => goTo(i)} className={`rounded-full transition-all duration-300 ${i === currentIndex ? 'w-6 h-2 bg-white' : 'w-2 h-2 bg-white/40 hover:bg-white/60'}`} />
          ))}
        </div>

        <div className="flex items-center gap-4 text-white/70 text-xs">
          <button onClick={() => setPlaying(!playing)} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
            {playing ? <FiPause className="w-4 h-4" /> : <FiPlay className="w-4 h-4" />}
          </button>
          <span>{currentIndex + 1} / {totalViews}</span>
        </div>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────
// Agent Info Section
// ──────────────────────────────────────────────

function AgentInfoCard({ isActive }: { isActive: boolean }) {
  return (
    <div className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-[0.875rem] p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${isActive ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
          <div>
            <p className="text-xs font-medium text-foreground">Caption & Message Agent</p>
            <p className="text-[10px] text-muted-foreground">Generates personalized captions, opening & closing messages</p>
          </div>
        </div>
        <Badge variant="secondary" className="text-[10px]">
          {isActive ? 'Active' : 'Ready'}
        </Badge>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────
// Main Page
// ──────────────────────────────────────────────

export default function Page() {
  const [view, setView] = useState<AppView>('landing')
  const [wizardStep, setWizardStep] = useState(0)
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set())
  const [showSampleData, setShowSampleData] = useState(false)
  const [agentActive, setAgentActive] = useState(false)

  const emptyData: SlideshowData = {
    recipientName: '',
    occasion: '',
    customOccasion: '',
    surpriseDate: null,
    slides: [],
    openingMessage: '',
    closingMessage: '',
    selectedMusic: 'romantic-piano',
    customMusicFile: null,
    sharingMode: 'immediate',
    relationshipContext: '',
  }

  const [data, setData] = useState<SlideshowData>(emptyData)

  useEffect(() => {
    if (showSampleData) {
      setData(prev => {
        const sample = getSampleData()
        return { ...sample, slides: prev.slides }
      })
    } else {
      setData(prev => ({
        ...emptyData,
        slides: prev.slides,
      }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSampleData])

  const canProceed = (): boolean => {
    const step = WIZARD_STEP_KEYS[wizardStep]
    switch (step) {
      case 'details':
        return data.recipientName.trim().length > 0 && data.occasion.length > 0 && data.surpriseDate !== null
      case 'media':
        return data.slides.length > 0
      case 'captions':
        return true
      case 'music':
        return data.selectedMusic.length > 0
      case 'sharing':
        return true
      case 'final':
        return true
      default:
        return true
    }
  }

  const goNext = () => {
    setCompletedSteps(prev => new Set(prev).add(wizardStep))
    setWizardStep(prev => Math.min(prev + 1, WIZARD_STEPS.length - 1))
  }

  const goBack = () => {
    setWizardStep(prev => Math.max(prev - 1, 0))
  }

  const startWizard = () => {
    setView('wizard')
    setWizardStep(0)
  }

  const stepTitles: Record<WizardStepName, string> = {
    details: 'Tell Us About Your Surprise',
    media: 'Upload Your Memories',
    captions: 'Add Captions & Messages',
    music: 'Set the Mood',
    sharing: 'Choose Sharing Mode',
    final: 'Review & Share',
  }

  const currentStepKey = WIZARD_STEP_KEYS[wizardStep] ?? 'details'

  return (
    <ErrorBoundary>
      <div
        className="min-h-screen bg-background text-foreground font-sans leading-relaxed tracking-tight"
        style={{ background: 'linear-gradient(135deg, hsl(350 35% 97%) 0%, hsl(340 30% 95%) 35%, hsl(330 25% 96%) 70%, hsl(355 30% 97%) 100%)' }}
      >
        {/* Preview overlay */}
        {view === 'preview' && (
          <PreviewOverlay data={data} onClose={() => setView('wizard')} />
        )}

        {/* Landing View */}
        {view === 'landing' && (
          <LandingView onStart={startWizard} />
        )}

        {/* Wizard View */}
        {view === 'wizard' && (
          <div className="min-h-screen flex flex-col">
            {/* Header */}
            <header className="flex items-center justify-between px-4 md:px-8 py-4">
              <button onClick={() => setView('landing')} className="flex items-center gap-2 text-foreground hover:text-primary transition-colors">
                <FiHeart className="w-4 h-4 text-primary" />
                <span className="font-serif text-xl font-bold tracking-tight">OurStory</span>
              </button>
              <div className="flex items-center gap-3">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer select-none">Sample Data</Label>
                <Switch
                  id="sample-toggle"
                  checked={showSampleData}
                  onCheckedChange={setShowSampleData}
                />
              </div>
            </header>

            {/* Wizard Content */}
            <div className="flex-1 flex flex-col items-center px-4 pb-8">
              <WizardProgress currentStep={wizardStep} completedSteps={completedSteps} />

              <div className="w-full max-w-2xl backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-[0.875rem] p-6 md:p-8">
                {/* Step title */}
                <div className="mb-6">
                  <h2 className="font-serif text-xl md:text-2xl font-bold tracking-tight">
                    {stepTitles[currentStepKey]}
                  </h2>
                </div>

                {/* Step Content */}
                {currentStepKey === 'details' && (
                  <StepDetails data={data} setData={setData} />
                )}
                {currentStepKey === 'media' && (
                  <StepMedia data={data} setData={setData} />
                )}
                {currentStepKey === 'captions' && (
                  <StepCaptions data={data} setData={setData} onAgentActive={setAgentActive} />
                )}
                {currentStepKey === 'music' && (
                  <StepMusic data={data} setData={setData} />
                )}
                {currentStepKey === 'sharing' && (
                  <StepSharing data={data} setData={setData} />
                )}
                {currentStepKey === 'final' && (
                  <StepFinal data={data} onPreview={() => setView('preview')} />
                )}

                {/* Navigation */}
                <div className="flex items-center justify-between mt-8 pt-6 border-t border-border/50">
                  {wizardStep > 0 ? (
                    <Button variant="ghost" onClick={goBack} className="gap-2">
                      <FiArrowLeft className="w-4 h-4" /> Back
                    </Button>
                  ) : (
                    <div />
                  )}
                  {wizardStep < WIZARD_STEPS.length - 1 && (
                    <Button onClick={goNext} disabled={!canProceed()} className="gap-2 shadow-md shadow-primary/15">
                      Next <FiArrowRight className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>

              {/* Agent Info */}
              <div className="mt-6 w-full max-w-2xl">
                <AgentInfoCard isActive={agentActive} />
              </div>
            </div>
          </div>
        )}
      </div>
    </ErrorBoundary>
  )
}
