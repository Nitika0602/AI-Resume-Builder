import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { toast } from '@/hooks/use-toast'
import { Plus, FileText, Sparkles, LogOut, Download, MessageCircle } from 'lucide-react'
import { ResumeHistory } from '@/components/ResumeHistory'
import { ResumeChatbot } from '@/components/ResumeChatbot'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface Resume {
  id: string
  title: string
  is_ai_enhanced: boolean
  created_at: string
  updated_at: string
}

const Dashboard = () => {
  const [resumes, setResumes] = useState<Resume[]>([])
  const [loading, setLoading] = useState(true)
  const [isChatbotOpen, setIsChatbotOpen] = useState(false)
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    fetchResumes()
  }, [])

  const fetchResumes = async () => {
    try {
      const { data, error } = await supabase
        .from('resumes')
        .select('id, title, is_ai_enhanced, created_at, updated_at')
        .order('updated_at', { ascending: false })

      if (error) throw error

      setResumes(data || [])
    } catch (error: any) {
      toast({
        title: 'Error loading resumes',
        description: error.message,
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const createNewResume = async () => {
    try {
      const { data, error } = await supabase
        .from('resumes')
        .insert([{
          user_id: user?.id,
          title: 'New Resume',
          personal_info: {
            fullName: '',
            email: user?.email || '',
            phone: '',
            location: '',
            website: '',
            summary: ''
          },
          experience: [],
          education: [],
          skills: [],
          projects: []
        }])
        .select()
        .single()

      if (error) throw error

      navigate(`/resume/${data.id}`)
    } catch (error: any) {
      toast({
        title: 'Error creating resume',
        description: error.message,
        variant: 'destructive',
      })
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/auth')
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading your resumes...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
            <h1 className="text-xl font-bold">AI Resume Builder</h1>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-sm text-muted-foreground">Welcome, {user?.email}</span>
            <Button variant="outline" onClick={() => setIsChatbotOpen(true)}>
              <MessageCircle className="w-4 h-4 mr-2" />
              Resume Assistant
            </Button>
            <Button variant="outline" onClick={handleSignOut}>
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-3xl font-bold">Resume Dashboard</h2>
            <p className="text-muted-foreground">Create and manage your professional resumes</p>
          </div>
          <Button onClick={createNewResume}>
            <Plus className="w-4 h-4 mr-2" />
            New Resume
          </Button>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="history">Resume History</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {resumes.length === 0 ? (
              <Card className="text-center py-12">
                <CardContent>
                  <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No resumes yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Create your first resume to get started with AI-powered resume building.
                  </p>
                  <Button onClick={createNewResume}>
                    <Plus className="w-4 h-4 mr-2" />
                    Create Your First Resume
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {resumes.map((resume) => (
                  <Card key={resume.id} className="hover:shadow-lg transition-shadow cursor-pointer">
                    <CardHeader>
                      <div className="flex justify-between items-start">
                        <CardTitle className="text-lg">{resume.title}</CardTitle>
                        {resume.is_ai_enhanced && (
                          <Badge variant="secondary" className="ml-2">
                            <Sparkles className="w-3 h-3 mr-1" />
                            AI Enhanced
                          </Badge>
                        )}
                      </div>
                      <CardDescription>
                        Created {formatDate(resume.created_at)}
                        {resume.updated_at !== resume.created_at && (
                          <span className="block">Updated {formatDate(resume.updated_at)}</span>
                        )}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/resume/${resume.id}`)}
                        className="flex-1"
                      >
                        <FileText className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/resume/${resume.id}/preview`)}
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="history">
            <ResumeHistory />
          </TabsContent>
        </Tabs>
      </main>

      <ResumeChatbot 
        isOpen={isChatbotOpen} 
        onClose={() => setIsChatbotOpen(false)} 
      />
    </div>
  )
}

export default Dashboard