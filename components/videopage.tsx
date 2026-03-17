"use client"

import type React from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { FileText, Globe, Highlighter, Zap, Clock, Maximize2, Plus } from "lucide-react"
import { useRouter } from "next/navigation"

interface FeatureCard {
  icon: React.ReactNode
  title: string
  description: string
}

const features: FeatureCard[] = [
  {
    icon: <FileText className="w-8 h-8 text-primary" />,
    title: "Auto-Captions on Any Video",
    description:
      "Voice to text captions on your videos, super accurate, fast, and smart. Perfect for social media and silent viewing.",
  },
  {
    icon: <Globe className="w-8 h-8 text-primary" />,
    title: "Works in 99+ Languages",
    description: "Support almost any language, we'll caption or translate it. No extra tools, no fuss.",
  },
  {
    icon: <Highlighter className="w-8 h-8 text-primary" />,
    title: "Word-by-Word Highlighting",
    description:
      "Watch the caption light up as the words are spoken. Great for following along and improving comprehension.",
  },
  {
    icon: <Zap className="w-8 h-8 text-primary" />,
    title: "So Easy, Anyone Can Use It",
    description: "Click, upload, done. No editing skills? No problem.",
  },
  {
    icon: <Clock className="w-8 h-8 text-primary" />,
    title: "Sharp 1080P Video Output",
    description: "Your videos stay crisp and clean, always. Ready to share anywhere.",
  },
  {
    icon: <Maximize2 className="w-8 h-8 text-primary" />,
    title: "Resize, Crop, or Zoom in Seconds",
    description: "Make it fit Instagram, TikTok, or YouTube, fast. No guesswork, just tap and adjust.",
  },
]

export default function VideoPage() {
  const router = useRouter()

  const handleAddSubtitles = () => {
    router.push('/automatic-subtitles')
  }

  const convertShortUrl = (url: string) => {
    const match = url.match(/shorts\/([\w-]+)/);
    return match ? `https://www.youtube.com/embed/${match[1]}` : url;
  };


  return (
    <div className="bg-gradient-to-tr from-gray-900 via-gray-900 to-blue-900/30 relative overflow-hidden min-h-screen">
      {/* Background grid pattern */}
      <div className="w-full h-full absolute flex flex-row justify-between left-0 lg:h-full lg:max-w-7xl lg:px-0 mx-auto px-0 right-0">
        <div className="w-1/3 lg:w-full h-full border-white/5 border-x"></div>
        <div className="hidden lg:block w-full h-full border-white/5 border-x"></div>
        <div className="w-1/3 lg:w-full h-full border-white/5 border-x"></div>
        <div className="hidden lg:block w-full h-full border-white/5 border-x"></div>
        <div className="w-1/3 lg:w-full h-full border-white/5 border-x"></div>
        <div className="hidden lg:block w-full h-full border-white/5 border-x"></div>
      </div>

      <section className="relative w-full py-12 md:py-16 lg:py-20 px-4 md:px-6">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="text-center mb-12 md:mb-16">
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4 text-balance text-white">
              Powerful Features for Your Videos
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Everything you need to create engaging, accessible video content
            </p>
          </div>

          {/* Feature Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16 md:mb-20">
            {features.map((feature, index) => (
              <Card key={index} className="hover:shadow-lg transition-shadow duration-300 border-border/50 bg-card/80 backdrop-blur-sm">
                <CardHeader>
                  <div className="mb-3">{feature.icon}</div>
                  <CardTitle className="text-xl text-card-foreground">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-base leading-relaxed">{feature.description}</CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="bg-gradient-to-b from-muted/20 to-muted/10 rounded-2xl p-8 md:p-12 lg:p-16 border border-border/50 backdrop-blur-sm">
            <div className="text-center mb-12">
              <h3 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-4 text-balance text-foreground">
                Boost up to 3x watch time, with Automatic AI subtitles!
              </h3>
              <p className="text-lg text-muted-foreground mb-2">
                Add <span className="font-bold text-primary">attention-grabbing, high-quality Automatic Subtitles</span>{" "}
                effortlessly,
              </p>
              <p className="text-muted-foreground">
                Increase watch time and engagement of your short videos, even at a Rock Concert.
              </p>
            </div>

            {/* CTA Button */}
            <div className="flex justify-center mb-12">
              <Button size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 py-6 text-lg" onClick={handleAddSubtitles}>
                ADD AUTOMATIC SUBTITLES NOW ⚡
              </Button>
            </div>

            {/* Mobile Mockups Section */}
            <div className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-4 lg:gap-8">
              {/* Left iPhone — YouTube Video */}
              <div className="flex-shrink-0 w-56 md:w-44 lg:w-56">
                <div className="relative bg-gradient-to-br from-gray-900 to-black rounded-[2.5rem] p-3 shadow-2xl border border-gray-700">
                  {/* Notch */}
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 w-24 h-4 bg-gray-800 rounded-b-2xl z-10"></div>

                  {/* Screen */}
                  <div className="bg-black rounded-[2rem] overflow-hidden aspect-[9/19.5] flex items-center justify-center">
                    <iframe
                      src={convertShortUrl("https://youtube.com/shorts/ABAMsL9zzuA?si=dK62UyDHXJHgV6tR")}
                      title="YouTube video"
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    ></iframe>
                  </div>
                </div>
              </div>

              {/* Plus Icon and Logo */}
              <div className="flex flex-col items-center gap-4">
                <Plus className="w-12 h-12 text-primary" />
                <div className="bg-primary rounded-full p-4 shadow-lg">
                  <div className="w-12 h-12 bg-primary-foreground rounded-full flex items-center justify-center font-bold text-primary">
                    ⚡
                  </div>
                </div>
                <span className="text-sm font-semibold text-muted-foreground">=</span>
              </div>

              {/* Right iPhone — Person Speaking */}
              <div className="flex-shrink-0 w-56 md:w-44 lg:w-56">
                <div className="relative bg-gradient-to-br from-gray-900 to-black rounded-[2.5rem] p-3 shadow-2xl border border-gray-700">
                  {/* Notch */}
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 w-24 h-4 bg-gray-800 rounded-b-2xl z-10"></div>

                  {/* Screen */}
                  <div className="bg-black rounded-[2rem] overflow-hidden aspect-[9/19.5] flex items-center justify-center">
                    <iframe
                      src={convertShortUrl("https://youtube.com/shorts/ABAMsL9zzuA?si=dK62UyDHXJHgV6tR")}
                      title="YouTube video"
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    ></iframe>
                  </div>
                </div>
              </div>
            </div>


            {/* Trust Section */}
            <div className="text-center mt-12">
              <p className="text-sm text-muted-foreground mb-2">Trusted by 1000+ creators and brands.</p>
              <div className="flex justify-center gap-2">
                <div className="flex -space-x-2">
                  {[...Array(8)].map((_, i) => (
                    <div
                      key={i}
                      className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-purple-600 border-2 border-background flex items-center justify-center text-xs font-bold text-white"
                    >
                      {String.fromCharCode(65 + i)}
                    </div>
                  ))}
                </div>
                <span className="ml-2 text-yellow-500">★★★★★</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
