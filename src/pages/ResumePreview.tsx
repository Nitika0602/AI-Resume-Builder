import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { supabase } from '@/integrations/supabase/client'
import { toast } from '@/hooks/use-toast'
import { ArrowLeft, Download, Mail, Phone, MapPin, Globe, Sparkles } from 'lucide-react'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

interface PersonalInfo {
  fullName: string
  email: string
  phone: string
  location: string
  website: string
  summary: string
}

interface Experience {
  id: string
  company: string
  position: string
  startDate: string
  endDate: string
  current: boolean
  description: string
}

interface Education {
  id: string
  institution: string
  degree: string
  field: string
  startDate: string
  endDate: string
  gpa?: string
}

interface Project {
  id: string
  name: string
  description: string
  technologies: string
  link?: string
}

interface ResumeData {
  id: string
  title: string
  personal_info: PersonalInfo
  experience: Experience[]
  education: Education[]
  skills: string[]
  projects: Project[]
  is_ai_enhanced: boolean
}

const ResumePreview = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const resumeRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState(false)
  const [resume, setResume] = useState<ResumeData | null>(null)

  useEffect(() => {
    if (id) {
      fetchResume()
    }
  }, [id])

  const fetchResume = async () => {
    try {
      const { data, error } = await supabase
        .from('resumes')
        .select('*')
        .eq('id', id)
        .single()

      if (error) throw error

      setResume({
        id: data.id,
        title: data.title,
        personal_info: (data.personal_info as unknown as PersonalInfo) || {} as PersonalInfo,
        experience: (data.experience as unknown as Experience[]) || [],
        education: (data.education as unknown as Education[]) || [],
        skills: (data.skills as unknown as string[]) || [],
        projects: (data.projects as unknown as Project[]) || [],
        is_ai_enhanced: data.is_ai_enhanced || false
      })
    } catch (error: any) {
      toast({
        title: 'Error loading resume',
        description: error.message,
        variant: 'destructive',
      })
      navigate('/dashboard')
    } finally {
      setLoading(false)
    }
  }

  const downloadPDF = async () => {
    if (!resumeRef.current || !resume) return

    setDownloading(true)
    try {
      const canvas = await html2canvas(resumeRef.current, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
      })

      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF('p', 'mm', 'a4')
      const imgWidth = 210
      const pageHeight = 295
      const imgHeight = (canvas.height * imgWidth) / canvas.width
      let heightLeft = imgHeight

      let position = 0

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
      heightLeft -= pageHeight

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight
        pdf.addPage()
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
        heightLeft -= pageHeight
      }

      pdf.save(`${resume.personal_info.fullName || 'Resume'}.pdf`)
      
      toast({
        title: 'Resume downloaded',
        description: 'Your resume has been downloaded as a PDF.',
      })
    } catch (error: any) {
      toast({
        title: 'Error downloading resume',
        description: 'Failed to generate PDF. Please try again.',
        variant: 'destructive',
      })
    } finally {
      setDownloading(false)
    }
  }

  const formatDate = (dateString: string) => {
    if (!dateString) return ''
    const date = new Date(dateString + '-01')
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
    })
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading resume...</p>
        </div>
      </div>
    )
  }

  if (!resume) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-2">Resume not found</h2>
          <p className="text-muted-foreground mb-4">The resume you're looking for doesn't exist.</p>
          <Button onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" onClick={() => navigate(`/resume/${resume.id}`)}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Editor
              </Button>
              <div>
                <h1 className="text-xl font-bold">{resume.title}</h1>
                {resume.is_ai_enhanced && (
                  <Badge variant="secondary" className="mt-1">
                    <Sparkles className="w-3 h-3 mr-1" />
                    AI Enhanced
                  </Badge>
                )}
              </div>
            </div>
            <Button onClick={downloadPDF} disabled={downloading}>
              {downloading ? (
                <>
                  <div className="w-4 h-4 mr-2 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Generating PDF...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 mr-2" />
                  Download PDF
                </>
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <div ref={resumeRef} className="bg-white text-black p-8 min-h-[1123px]">
                {/* Header */}
                <header className="mb-8">
                  <h1 className="text-4xl font-bold text-gray-900 mb-2">
                    {resume.personal_info.fullName || 'Your Name'}
                  </h1>
                  <div className="flex flex-wrap gap-4 text-sm text-gray-600 mb-4">
                    {resume.personal_info.email && (
                      <div className="flex items-center gap-1">
                        <Mail className="w-4 h-4" />
                        {resume.personal_info.email}
                      </div>
                    )}
                    {resume.personal_info.phone && (
                      <div className="flex items-center gap-1">
                        <Phone className="w-4 h-4" />
                        {resume.personal_info.phone}
                      </div>
                    )}
                    {resume.personal_info.location && (
                      <div className="flex items-center gap-1">
                        <MapPin className="w-4 h-4" />
                        {resume.personal_info.location}
                      </div>
                    )}
                    {resume.personal_info.website && (
                      <div className="flex items-center gap-1">
                        <Globe className="w-4 h-4" />
                        {resume.personal_info.website}
                      </div>
                    )}
                  </div>
                  {resume.personal_info.summary && (
                    <p className="text-gray-700 leading-relaxed">
                      {resume.personal_info.summary}
                    </p>
                  )}
                </header>

                {/* Experience */}
                {resume.experience.length > 0 && (
                  <section className="mb-8">
                    <h2 className="text-2xl font-bold text-gray-900 mb-4 border-b-2 border-gray-300 pb-2">
                      Professional Experience
                    </h2>
                    <div className="space-y-6">
                      {resume.experience.map((exp) => (
                        <div key={exp.id}>
                          <div className="flex justify-between items-start mb-2">
                            <div>
                              <h3 className="text-lg font-semibold text-gray-900">{exp.position}</h3>
                              <p className="text-gray-700">{exp.company}</p>
                            </div>
                            <div className="text-sm text-gray-600">
                              {formatDate(exp.startDate)} - {exp.current ? 'Present' : formatDate(exp.endDate)}
                            </div>
                          </div>
                          {exp.description && (
                            <div className="text-gray-700 whitespace-pre-line">
                              {exp.description.split('\n').map((line, index) => (
                                <p key={index} className="mb-1">{line}</p>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Education */}
                {resume.education.length > 0 && (
                  <section className="mb-8">
                    <h2 className="text-2xl font-bold text-gray-900 mb-4 border-b-2 border-gray-300 pb-2">
                      Education
                    </h2>
                    <div className="space-y-4">
                      {resume.education.map((edu) => (
                        <div key={edu.id}>
                          <div className="flex justify-between items-start">
                            <div>
                              <h3 className="text-lg font-semibold text-gray-900">
                                {edu.degree} in {edu.field}
                              </h3>
                              <p className="text-gray-700">{edu.institution}</p>
                              {edu.gpa && (
                                <p className="text-sm text-gray-600">GPA: {edu.gpa}</p>
                              )}
                            </div>
                            <div className="text-sm text-gray-600">
                              {formatDate(edu.startDate)} - {formatDate(edu.endDate)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Skills */}
                {resume.skills.length > 0 && (
                  <section className="mb-8">
                    <h2 className="text-2xl font-bold text-gray-900 mb-4 border-b-2 border-gray-300 pb-2">
                      Skills
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {resume.skills.map((skill, index) => (
                        <span
                          key={index}
                          className="px-3 py-1 bg-gray-200 text-gray-800 rounded-md text-sm"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </section>
                )}

                {/* Projects */}
                {resume.projects.length > 0 && (
                  <section className="mb-8">
                    <h2 className="text-2xl font-bold text-gray-900 mb-4 border-b-2 border-gray-300 pb-2">
                      Projects
                    </h2>
                    <div className="space-y-4">
                      {resume.projects.map((project) => (
                        <div key={project.id}>
                          <div className="flex justify-between items-start mb-2">
                            <h3 className="text-lg font-semibold text-gray-900">{project.name}</h3>
                            {project.link && (
                              <span className="text-sm text-blue-600">{project.link}</span>
                            )}
                          </div>
                          {project.technologies && (
                            <p className="text-sm text-gray-600 mb-2">
                              <strong>Technologies:</strong> {project.technologies}
                            </p>
                          )}
                          {project.description && (
                            <p className="text-gray-700">{project.description}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}

export default ResumePreview