import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { toast } from '@/hooks/use-toast'
import { 
  ArrowLeft, 
  Save, 
  Sparkles, 
  Plus, 
  Trash2, 
  Loader2,
  Eye,
  FileText,
  Download
} from 'lucide-react'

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

const ResumeBuilder = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [pdfGenerating, setPdfGenerating] = useState(false)
  const [resume, setResume] = useState<ResumeData | null>(null)
  const [activeTab, setActiveTab] = useState('personal')
  const [autoSaveTimeout, setAutoSaveTimeout] = useState<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (id) {
      fetchResume()
    }
  }, [id])

  // Auto-save effect
  useEffect(() => {
    if (resume && resume.id) {
      // Clear existing timeout
      if (autoSaveTimeout) {
        clearTimeout(autoSaveTimeout)
      }
      
      // Set new timeout for auto-save
      const timeout = setTimeout(() => {
        autoSaveResume()
      }, 2000) // Auto-save after 2 seconds of inactivity
      
      setAutoSaveTimeout(timeout)
    }

    // Cleanup function
    return () => {
      if (autoSaveTimeout) {
        clearTimeout(autoSaveTimeout)
      }
    }
  }, [resume?.personal_info, resume?.experience, resume?.education, resume?.skills, resume?.projects, resume?.title])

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
        personal_info: (data.personal_info as unknown as PersonalInfo) || {
          fullName: '',
          email: user?.email || '',
          phone: '',
          location: '',
          website: '',
          summary: ''
        },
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

  const autoSaveResume = async () => {
    if (!resume) return

    try {
      const { error } = await supabase
        .from('resumes')
        .update({
          title: resume.title,
          personal_info: resume.personal_info as any,
          experience: resume.experience as any,
          education: resume.education as any,
          skills: resume.skills as any,
          projects: resume.projects as any,
          is_ai_enhanced: resume.is_ai_enhanced
        })
        .eq('id', resume.id)

      if (error) throw error
    } catch (error: any) {
      console.error('Auto-save failed:', error.message)
    }
  }

  const saveResume = async () => {
    if (!resume) return

    setSaving(true)
    try {
      const { error } = await supabase
        .from('resumes')
        .update({
          title: resume.title,
          personal_info: resume.personal_info as any,
          experience: resume.experience as any,
          education: resume.education as any,
          skills: resume.skills as any,
          projects: resume.projects as any,
          is_ai_enhanced: resume.is_ai_enhanced
        })
        .eq('id', resume.id)

      if (error) throw error

      toast({
        title: 'Resume saved',
        description: 'Your changes have been saved successfully.',
      })
    } catch (error: any) {
      toast({
        title: 'Error saving resume',
        description: error.message,
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const enhanceWithAI = async () => {
    if (!resume) return

    setAiLoading(true)
    try {
      const response = await supabase.functions.invoke('enhance-resume', {
        body: {
          personalInfo: resume.personal_info,
          experience: resume.experience,
          education: resume.education,
          skills: resume.skills,
          projects: resume.projects
        }
      })

      if (response.error) throw response.error

      const enhancedData = response.data
      setResume(prev => prev ? {
        ...prev,
        personal_info: { ...prev.personal_info, summary: enhancedData.summary },
        experience: enhancedData.experience,
        skills: enhancedData.skills,
        is_ai_enhanced: true
      } : null)

      toast({
        title: 'Resume enhanced with AI',
        description: 'Your resume has been improved with AI suggestions.',
      })
    } catch (error: any) {
      toast({
        title: 'Error enhancing resume',
        description: error.message,
        variant: 'destructive',
      })
    } finally {
      setAiLoading(false)
    }
  }

  const generatePDF = async () => {
    if (!resume) return

    setPdfGenerating(true)
    try {
      const response = await supabase.functions.invoke('generate-resume-pdf', {
        body: { resumeId: resume.id }
      })

      if (response.error) throw response.error

      toast({
        title: 'PDF Generated',
        description: 'Your resume PDF has been generated successfully!',
      })
    } catch (error: any) {
      toast({
        title: 'Error generating PDF',
        description: error.message,
        variant: 'destructive',
      })
    } finally {
      setPdfGenerating(false)
    }
  }

  const addExperience = () => {
    if (!resume) return
    const newExp: Experience = {
      id: Math.random().toString(36).substr(2, 9),
      company: '',
      position: '',
      startDate: '',
      endDate: '',
      current: false,
      description: ''
    }
    setResume(prev => prev ? {
      ...prev,
      experience: [...prev.experience, newExp]
    } : null)
  }

  const removeExperience = (id: string) => {
    if (!resume) return
    setResume(prev => prev ? {
      ...prev,
      experience: prev.experience.filter(exp => exp.id !== id)
    } : null)
  }

  const updateExperience = (id: string, field: keyof Experience, value: any) => {
    if (!resume) return
    setResume(prev => prev ? {
      ...prev,
      experience: prev.experience.map(exp => 
        exp.id === id ? { ...exp, [field]: value } : exp
      )
    } : null)
  }

  const addEducation = () => {
    if (!resume) return
    const newEdu: Education = {
      id: Math.random().toString(36).substr(2, 9),
      institution: '',
      degree: '',
      field: '',
      startDate: '',
      endDate: '',
      gpa: ''
    }
    setResume(prev => prev ? {
      ...prev,
      education: [...prev.education, newEdu]
    } : null)
  }

  const removeEducation = (id: string) => {
    if (!resume) return
    setResume(prev => prev ? {
      ...prev,
      education: prev.education.filter(edu => edu.id !== id)
    } : null)
  }

  const updateEducation = (id: string, field: keyof Education, value: any) => {
    if (!resume) return
    setResume(prev => prev ? {
      ...prev,
      education: prev.education.map(edu => 
        edu.id === id ? { ...edu, [field]: value } : edu
      )
    } : null)
  }

  const addProject = () => {
    if (!resume) return
    const newProject: Project = {
      id: Math.random().toString(36).substr(2, 9),
      name: '',
      description: '',
      technologies: '',
      link: ''
    }
    setResume(prev => prev ? {
      ...prev,
      projects: [...prev.projects, newProject]
    } : null)
  }

  const removeProject = (id: string) => {
    if (!resume) return
    setResume(prev => prev ? {
      ...prev,
      projects: prev.projects.filter(proj => proj.id !== id)
    } : null)
  }

  const updateProject = (id: string, field: keyof Project, value: any) => {
    if (!resume) return
    setResume(prev => prev ? {
      ...prev,
      projects: prev.projects.map(proj => 
        proj.id === id ? { ...proj, [field]: value } : proj
      )
    } : null)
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
              <Button variant="ghost" onClick={() => navigate('/dashboard')}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
              <div>
                <Input
                  value={resume.title}
                  onChange={(e) => setResume(prev => prev ? { ...prev, title: e.target.value } : null)}
                  className="text-xl font-bold border-none p-0 h-auto bg-transparent"
                  placeholder="Resume Title"
                />
                {resume.is_ai_enhanced && (
                  <Badge variant="secondary" className="mt-1">
                    <Sparkles className="w-3 h-3 mr-1" />
                    AI Enhanced
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                onClick={() => navigate(`/resume/${resume.id}/preview`)}
              >
                <Eye className="w-4 h-4 mr-2" />
                Preview
              </Button>
              <Button
                variant="outline"
                onClick={generatePDF}
                disabled={pdfGenerating}
              >
                {pdfGenerating && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <FileText className="w-4 h-4 mr-2" />
                Generate PDF
              </Button>
              <Button
                variant="outline"
                onClick={enhanceWithAI}
                disabled={aiLoading}
              >
                {aiLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <Sparkles className="w-4 h-4 mr-2" />
                Enhance with AI
              </Button>
              <Button onClick={saveResume} disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <Save className="w-4 h-4 mr-2" />
                Save
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="personal">Personal</TabsTrigger>
            <TabsTrigger value="experience">Experience</TabsTrigger>
            <TabsTrigger value="education">Education</TabsTrigger>
            <TabsTrigger value="skills">Skills</TabsTrigger>
            <TabsTrigger value="projects">Projects</TabsTrigger>
          </TabsList>

          <TabsContent value="personal" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Personal Information</CardTitle>
                <CardDescription>Basic contact information and professional summary</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="fullName">Full Name</Label>
                    <Input
                      id="fullName"
                      value={resume.personal_info.fullName}
                      onChange={(e) => setResume(prev => prev ? {
                        ...prev,
                        personal_info: { ...prev.personal_info, fullName: e.target.value }
                      } : null)}
                      placeholder="John Doe"
                    />
                  </div>
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={resume.personal_info.email}
                      onChange={(e) => setResume(prev => prev ? {
                        ...prev,
                        personal_info: { ...prev.personal_info, email: e.target.value }
                      } : null)}
                      placeholder="john@example.com"
                    />
                  </div>
                  <div>
                    <Label htmlFor="phone">Phone</Label>
                    <Input
                      id="phone"
                      value={resume.personal_info.phone}
                      onChange={(e) => setResume(prev => prev ? {
                        ...prev,
                        personal_info: { ...prev.personal_info, phone: e.target.value }
                      } : null)}
                      placeholder="+1 (555) 123-4567"
                    />
                  </div>
                  <div>
                    <Label htmlFor="location">Location</Label>
                    <Input
                      id="location"
                      value={resume.personal_info.location}
                      onChange={(e) => setResume(prev => prev ? {
                        ...prev,
                        personal_info: { ...prev.personal_info, location: e.target.value }
                      } : null)}
                      placeholder="New York, NY"
                    />
                  </div>
                  <div>
                    <Label htmlFor="website">Website</Label>
                    <Input
                      id="website"
                      value={resume.personal_info.website}
                      onChange={(e) => setResume(prev => prev ? {
                        ...prev,
                        personal_info: { ...prev.personal_info, website: e.target.value }
                      } : null)}
                      placeholder="https://johndoe.com"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="summary">Professional Summary</Label>
                  <Textarea
                    id="summary"
                    value={resume.personal_info.summary}
                    onChange={(e) => setResume(prev => prev ? {
                      ...prev,
                      personal_info: { ...prev.personal_info, summary: e.target.value }
                    } : null)}
                    placeholder="A brief summary of your professional background and key achievements..."
                    rows={4}
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="experience" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Work Experience</CardTitle>
                  <CardDescription>Add your professional work experience</CardDescription>
                </div>
                <Button onClick={addExperience}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Experience
                </Button>
              </CardHeader>
              <CardContent className="space-y-6">
                {resume.experience.map((exp, index) => (
                  <Card key={exp.id} className="p-4">
                    <div className="flex justify-between items-start mb-4">
                      <h4 className="font-medium">Experience #{index + 1}</h4>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeExperience(exp.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>Company</Label>
                        <Input
                          value={exp.company}
                          onChange={(e) => updateExperience(exp.id, 'company', e.target.value)}
                          placeholder="Company Name"
                        />
                      </div>
                      <div>
                        <Label>Position</Label>
                        <Input
                          value={exp.position}
                          onChange={(e) => updateExperience(exp.id, 'position', e.target.value)}
                          placeholder="Job Title"
                        />
                      </div>
                      <div>
                        <Label>Start Date</Label>
                        <Input
                          type="month"
                          value={exp.startDate}
                          onChange={(e) => updateExperience(exp.id, 'startDate', e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>End Date</Label>
                        <Input
                          type="month"
                          value={exp.endDate}
                          onChange={(e) => updateExperience(exp.id, 'endDate', e.target.value)}
                          disabled={exp.current}
                        />
                        <div className="flex items-center space-x-2 mt-2">
                          <input
                            type="checkbox"
                            id={`current-${exp.id}`}
                            checked={exp.current}
                            onChange={(e) => updateExperience(exp.id, 'current', e.target.checked)}
                          />
                          <Label htmlFor={`current-${exp.id}`} className="text-sm">Current position</Label>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4">
                      <Label>Description</Label>
                      <Textarea
                        value={exp.description}
                        onChange={(e) => updateExperience(exp.id, 'description', e.target.value)}
                        placeholder="Describe your responsibilities and achievements..."
                        rows={3}
                      />
                    </div>
                  </Card>
                ))}
                {resume.experience.length === 0 && (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground mb-4">No work experience added yet.</p>
                    <Button onClick={addExperience}>
                      <Plus className="w-4 h-4 mr-2" />
                      Add Your First Experience
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="education" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Education</CardTitle>
                  <CardDescription>Add your educational background</CardDescription>
                </div>
                <Button onClick={addEducation}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Education
                </Button>
              </CardHeader>
              <CardContent className="space-y-6">
                {resume.education.map((edu, index) => (
                  <Card key={edu.id} className="p-4">
                    <div className="flex justify-between items-start mb-4">
                      <h4 className="font-medium">Education #{index + 1}</h4>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeEducation(edu.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>Institution</Label>
                        <Input
                          value={edu.institution}
                          onChange={(e) => updateEducation(edu.id, 'institution', e.target.value)}
                          placeholder="University Name"
                        />
                      </div>
                      <div>
                        <Label>Degree</Label>
                        <Input
                          value={edu.degree}
                          onChange={(e) => updateEducation(edu.id, 'degree', e.target.value)}
                          placeholder="Bachelor's, Master's, etc."
                        />
                      </div>
                      <div>
                        <Label>Field of Study</Label>
                        <Input
                          value={edu.field}
                          onChange={(e) => updateEducation(edu.id, 'field', e.target.value)}
                          placeholder="Computer Science, Business, etc."
                        />
                      </div>
                      <div>
                        <Label>GPA (Optional)</Label>
                        <Input
                          value={edu.gpa || ''}
                          onChange={(e) => updateEducation(edu.id, 'gpa', e.target.value)}
                          placeholder="3.8"
                        />
                      </div>
                      <div>
                        <Label>Start Date</Label>
                        <Input
                          type="month"
                          value={edu.startDate}
                          onChange={(e) => updateEducation(edu.id, 'startDate', e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>End Date</Label>
                        <Input
                          type="month"
                          value={edu.endDate}
                          onChange={(e) => updateEducation(edu.id, 'endDate', e.target.value)}
                        />
                      </div>
                    </div>
                  </Card>
                ))}
                {resume.education.length === 0 && (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground mb-4">No education added yet.</p>
                    <Button onClick={addEducation}>
                      <Plus className="w-4 h-4 mr-2" />
                      Add Your First Education
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="skills" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Skills</CardTitle>
                <CardDescription>Add your technical and professional skills</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="skills">Skills (comma-separated)</Label>
                    <Textarea
                      id="skills"
                      value={resume.skills.join(', ')}
                      onChange={(e) => setResume(prev => prev ? {
                        ...prev,
                        skills: e.target.value.split(',').map(skill => skill.trim()).filter(Boolean)
                      } : null)}
                      placeholder="JavaScript, React, Node.js, Python, SQL, Project Management"
                      rows={4}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {resume.skills.map((skill, index) => (
                      <Badge key={index} variant="secondary">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="projects" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Projects</CardTitle>
                  <CardDescription>Showcase your personal and professional projects</CardDescription>
                </div>
                <Button onClick={addProject}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Project
                </Button>
              </CardHeader>
              <CardContent className="space-y-6">
                {resume.projects.map((project, index) => (
                  <Card key={project.id} className="p-4">
                    <div className="flex justify-between items-start mb-4">
                      <h4 className="font-medium">Project #{index + 1}</h4>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeProject(project.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>Project Name</Label>
                        <Input
                          value={project.name}
                          onChange={(e) => updateProject(project.id, 'name', e.target.value)}
                          placeholder="Project Name"
                        />
                      </div>
                      <div>
                        <Label>Project Link (Optional)</Label>
                        <Input
                          value={project.link || ''}
                          onChange={(e) => updateProject(project.id, 'link', e.target.value)}
                          placeholder="https://github.com/username/project"
                        />
                      </div>
                    </div>
                    <div className="mt-4">
                      <Label>Technologies Used</Label>
                      <Input
                        value={project.technologies}
                        onChange={(e) => updateProject(project.id, 'technologies', e.target.value)}
                        placeholder="React, TypeScript, Node.js"
                      />
                    </div>
                    <div className="mt-4">
                      <Label>Description</Label>
                      <Textarea
                        value={project.description}
                        onChange={(e) => updateProject(project.id, 'description', e.target.value)}
                        placeholder="Describe what the project does and your role in it..."
                        rows={3}
                      />
                    </div>
                  </Card>
                ))}
                {resume.projects.length === 0 && (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground mb-4">No projects added yet.</p>
                    <Button onClick={addProject}>
                      <Plus className="w-4 h-4 mr-2" />
                      Add Your First Project
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}

export default ResumeBuilder