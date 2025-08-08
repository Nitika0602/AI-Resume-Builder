import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const geminiApiKey = Deno.env.get('GEMINI_API_KEY');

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
    const { personalInfo, experience, education, skills, projects } = await req.json();

    if (!geminiApiKey) {
      throw new Error('Gemini API key is not configured');
    }

    console.log('Processing resume enhancement request...');

    // Prepare the prompt for Gemini
    const prompt = `
You are an expert resume writer and career coach. Your task is to enhance and improve the following resume information. Please analyze the provided information and return improved content in the same structure.

PERSONAL INFO:
Name: ${personalInfo.fullName}
Email: ${personalInfo.email}
Phone: ${personalInfo.phone}
Location: ${personalInfo.location}
Website: ${personalInfo.website}
Current Summary: ${personalInfo.summary}

EXPERIENCE:
${experience.map((exp: any) => `
Company: ${exp.company}
Position: ${exp.position}
Duration: ${exp.startDate} - ${exp.current ? 'Present' : exp.endDate}
Description: ${exp.description}
`).join('\n')}

EDUCATION:
${education.map((edu: any) => `
Institution: ${edu.institution}
Degree: ${edu.degree} in ${edu.field}
Duration: ${edu.startDate} - ${edu.endDate}
GPA: ${edu.gpa || 'N/A'}
`).join('\n')}

SKILLS:
${skills.join(', ')}

PROJECTS:
${projects.map((proj: any) => `
Name: ${proj.name}
Technologies: ${proj.technologies}
Description: ${proj.description}
Link: ${proj.link || 'N/A'}
`).join('\n')}

Please provide enhanced content with the following improvements:
1. Write a compelling professional summary (2-3 sentences)
2. Improve experience descriptions with action verbs, quantified achievements, and impact statements
3. Suggest additional relevant skills based on the experience and projects
4. Return the response in the following JSON format:

{
  "summary": "Enhanced professional summary here",
  "experience": [
    {
      "id": "existing_id",
      "company": "company_name",
      "position": "position_title", 
      "startDate": "YYYY-MM",
      "endDate": "YYYY-MM",
      "current": boolean,
      "description": "Enhanced description with bullet points separated by \\n• "
    }
  ],
  "skills": ["enhanced", "skill", "list", "with", "additions"]
}

Focus on:
- Using strong action verbs (Led, Developed, Implemented, Achieved, etc.)
- Adding quantified results where possible (percentages, numbers, metrics)
- Making descriptions ATS-friendly with relevant keywords
- Ensuring professional tone and clarity
- Adding 3-5 additional relevant skills based on the experience
`;

    // Make request to Gemini API
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=' + geminiApiKey, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 2048,
        },
        safetySettings: [
          {
            category: "HARM_CATEGORY_HARASSMENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_HATE_SPEECH", 
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_DANGEROUS_CONTENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          }
        ]
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json();
    console.log('Gemini API response received');

    const generatedText = data.candidates[0].content.parts[0].text;
    
    // Extract JSON from the response
    const jsonMatch = generatedText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Could not parse JSON from Gemini response');
    }

    const enhancedData = JSON.parse(jsonMatch[0]);
    
    // Merge the enhanced data with original IDs
    const enhancedExperience = enhancedData.experience.map((enhancedExp: any, index: number) => ({
      ...experience[index],
      description: enhancedExp.description
    }));

    const result = {
      summary: enhancedData.summary,
      experience: enhancedExperience,
      skills: enhancedData.skills
    };

    console.log('Resume enhancement completed successfully');

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in enhance-resume function:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});