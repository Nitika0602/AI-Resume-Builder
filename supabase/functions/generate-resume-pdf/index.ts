import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.53.0';

const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { resumeId } = await req.json();
    const authHeader = req.headers.get('Authorization');
    
    if (!authHeader) {
      throw new Error('Authorization header is required');
    }

    // Create Supabase client with service role key for admin operations
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get user ID from auth header
    const userClient = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } }
    });
    
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) {
      throw new Error('Authentication required');
    }

    console.log('Fetching resume data for ID:', resumeId);

    // Fetch resume data
    const { data: resume, error: resumeError } = await supabase
      .from('resumes')
      .select('*')
      .eq('id', resumeId)
      .eq('user_id', userData.user.id)
      .single();

    if (resumeError || !resume) {
      throw new Error('Resume not found');
    }

    console.log('Generating PDF content...');

    // Generate professional HTML content
    const htmlContent = generateProfessionalHtml(resume);
    
    // Create PDF-like content (in a real production environment, you'd use a proper PDF service)
    // For now, we'll create an HTML file that can be printed as PDF by the browser
    const pdfBuffer = new TextEncoder().encode(htmlContent);
    
    // Upload to Supabase Storage
    const fileName = `${userData.user.id}/${resumeId}-${Date.now()}.html`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('resume-pdfs')
      .upload(fileName, pdfBuffer, {
        contentType: 'text/html',
        upsert: true
      });

    if (uploadError) {
      throw new Error(`Failed to upload resume file: ${uploadError.message}`);
    }

    console.log('Resume file uploaded successfully:', fileName);

    // Update resume record with PDF info
    const { error: updateError } = await supabase
      .from('resumes')
      .update({
        pdf_file_path: fileName,
        pdf_generated_at: new Date().toISOString()
      })
      .eq('id', resumeId);

    if (updateError) {
      console.error('Failed to update resume record:', updateError);
    }

    // Get the public URL for the uploaded file
    const { data: urlData } = supabase.storage
      .from('resume-pdfs')
      .getPublicUrl(fileName);

    return new Response(JSON.stringify({ 
      success: true, 
      pdfPath: fileName,
      publicUrl: urlData.publicUrl,
      message: 'Resume generated and uploaded successfully'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in generate-resume-pdf function:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

function generateProfessionalHtml(resume: any): string {
  const personalInfo = resume.personal_info || {};
  const experience = resume.experience || [];
  const education = resume.education || [];
  const skills = resume.skills || [];
  const projects = resume.projects || [];

  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString + '-01');
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
    });
  };

  return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Resume - ${personalInfo.fullName || 'Professional Resume'}</title>
    <style>
        @page {
            margin: 0.5in;
            size: A4;
        }
        
        * {
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Segoe UI', 'Arial', sans-serif;
            line-height: 1.6;
            color: #2c3e50;
            margin: 0;
            padding: 0;
            background: #fff;
            font-size: 11pt;
        }
        
        .resume-container {
            max-width: 8.5in;
            margin: 0 auto;
            background: white;
            min-height: 11in;
        }
        
        .header {
            text-align: center;
            border-bottom: 3px solid #3498db;
            padding-bottom: 20px;
            margin-bottom: 30px;
            background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
            padding: 30px 20px 20px;
            margin: -20px -20px 30px -20px;
        }
        
        .name {
            font-size: 28pt;
            font-weight: 700;
            color: #2c3e50;
            margin-bottom: 10px;
            letter-spacing: 1px;
        }
        
        .contact-info {
            display: flex;
            justify-content: center;
            flex-wrap: wrap;
            gap: 15px;
            font-size: 10pt;
            color: #34495e;
            margin-bottom: 15px;
        }
        
        .contact-item {
            display: flex;
            align-items: center;
            gap: 5px;
        }
        
        .summary {
            font-style: italic;
            color: #2c3e50;
            margin-top: 15px;
            padding: 15px;
            background: rgba(52, 152, 219, 0.1);
            border-left: 4px solid #3498db;
            border-radius: 4px;
        }
        
        .section {
            margin-bottom: 25px;
            page-break-inside: avoid;
        }
        
        .section-title {
            font-size: 14pt;
            font-weight: 700;
            color: #2c3e50;
            text-transform: uppercase;
            border-bottom: 2px solid #3498db;
            padding-bottom: 8px;
            margin-bottom: 20px;
            letter-spacing: 1px;
        }
        
        .job, .edu-item, .project {
            margin-bottom: 20px;
            padding-bottom: 15px;
            border-bottom: 1px solid #ecf0f1;
        }
        
        .job:last-child, .edu-item:last-child, .project:last-child {
            border-bottom: none;
        }
        
        .job-header, .edu-header, .project-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 8px;
        }
        
        .job-title, .edu-title, .project-title {
            font-weight: 700;
            color: #2c3e50;
            font-size: 12pt;
        }
        
        .company, .institution {
            color: #3498db;
            font-weight: 600;
            font-size: 11pt;
        }
        
        .duration {
            color: #7f8c8d;
            font-size: 10pt;
            font-weight: 500;
            text-align: right;
            white-space: nowrap;
        }
        
        .description {
            margin-top: 8px;
            color: #34495e;
            line-height: 1.6;
        }
        
        .description ul {
            margin: 5px 0;
            padding-left: 20px;
        }
        
        .description li {
            margin-bottom: 3px;
        }
        
        .skills-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
            gap: 8px;
            margin-top: 10px;
        }
        
        .skill {
            background: linear-gradient(135deg, #3498db, #2980b9);
            color: white;
            padding: 6px 12px;
            border-radius: 20px;
            font-size: 10pt;
            text-align: center;
            font-weight: 500;
            box-shadow: 0 2px 4px rgba(52, 152, 219, 0.3);
        }
        
        .technologies {
            color: #7f8c8d;
            font-size: 10pt;
            margin-top: 5px;
            font-style: italic;
        }
        
        .project-link {
            color: #3498db;
            text-decoration: none;
            font-size: 10pt;
            margin-top: 5px;
            display: inline-block;
        }
        
        .gpa {
            color: #27ae60;
            font-weight: 600;
            font-size: 10pt;
        }
        
        @media print {
            body {
                font-size: 10pt;
            }
            .resume-container {
                box-shadow: none;
                margin: 0;
                padding: 0;
            }
            .header {
                margin: 0 0 20px 0;
                padding: 20px 0 15px;
            }
            .name {
                font-size: 24pt;
            }
        }
    </style>
</head>
<body>
    <div class="resume-container">
        <div class="header">
            <div class="name">${personalInfo.fullName || 'Professional Resume'}</div>
            <div class="contact-info">
                ${personalInfo.email ? `<div class="contact-item">📧 ${personalInfo.email}</div>` : ''}
                ${personalInfo.phone ? `<div class="contact-item">📱 ${personalInfo.phone}</div>` : ''}
                ${personalInfo.location ? `<div class="contact-item">📍 ${personalInfo.location}</div>` : ''}
                ${personalInfo.website ? `<div class="contact-item">🌐 ${personalInfo.website}</div>` : ''}
            </div>
            ${personalInfo.summary ? `<div class="summary">${personalInfo.summary}</div>` : ''}
        </div>

        ${experience.length > 0 ? `
        <div class="section">
            <div class="section-title">Professional Experience</div>
            ${experience.map((exp: any) => `
            <div class="job">
                <div class="job-header">
                    <div>
                        <div class="job-title">${exp.position || ''}</div>
                        <div class="company">${exp.company || ''}</div>
                    </div>
                    <div class="duration">${formatDate(exp.startDate)} - ${exp.current ? 'Present' : formatDate(exp.endDate)}</div>
                </div>
                ${exp.description ? `<div class="description">${exp.description.split('\n').map((line: string) => line.trim() ? `<p style="margin-bottom: 4px;">${line}</p>` : '').filter(Boolean).join('')}</div>` : ''}
            </div>
            `).join('')}
        </div>` : ''}

        ${education.length > 0 ? `
        <div class="section">
            <div class="section-title">Education</div>
            ${education.map((edu: any) => `
            <div class="edu-item">
                <div class="edu-header">
                    <div>
                        <div class="edu-title">${edu.degree || ''} in ${edu.field || ''}</div>
                        <div class="institution">${edu.institution || ''}</div>
                        ${edu.gpa ? `<div class="gpa">GPA: ${edu.gpa}</div>` : ''}
                    </div>
                    <div class="duration">${formatDate(edu.startDate)} - ${formatDate(edu.endDate)}</div>
                </div>
            </div>
            `).join('')}
        </div>` : ''}

        ${skills.length > 0 ? `
        <div class="section">
            <div class="section-title">Skills</div>
            <div class="skills-grid">
                ${skills.map((skill: string) => `<div class="skill">${skill}</div>`).join('')}
            </div>
        </div>` : ''}

        ${projects.length > 0 ? `
        <div class="section">
            <div class="section-title">Projects</div>
            ${projects.map((project: any) => `
            <div class="project">
                <div class="project-header">
                    <div>
                        <div class="project-title">${project.name || ''}</div>
                        ${project.technologies ? `<div class="technologies">Technologies: ${project.technologies}</div>` : ''}
                    </div>
                </div>
                ${project.description ? `<div class="description">${project.description}</div>` : ''}
                ${project.link ? `<a href="${project.link}" class="project-link">🔗 View Project</a>` : ''}
            </div>
            `).join('')}
        </div>` : ''}
    </div>
</body>
</html>`;
}