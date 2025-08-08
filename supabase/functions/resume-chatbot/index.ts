import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4';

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
    const { message, conversationId } = await req.json();
    
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user from auth header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('Authorization header required');
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (authError || !user) {
      throw new Error('Invalid authorization');
    }

    console.log('Processing chat request for user:', user.id);

    // Get conversation or create new one
    let currentConversationId = conversationId;
    
    if (!currentConversationId) {
      const { data: newConversation, error: conversationError } = await supabase
        .from('chat_conversations')
        .insert([{
          user_id: user.id,
          title: message.slice(0, 50) + (message.length > 50 ? '...' : '')
        }])
        .select()
        .single();

      if (conversationError) {
        console.error('Error creating conversation:', conversationError);
        throw conversationError;
      }

      currentConversationId = newConversation.id;
    }

    // Save user message
    const { error: userMessageError } = await supabase
      .from('chat_messages')
      .insert([{
        conversation_id: currentConversationId,
        role: 'user',
        content: message
      }]);

    if (userMessageError) {
      console.error('Error saving user message:', userMessageError);
      throw userMessageError;
    }

    // Get conversation history for context
    const { data: messageHistory, error: historyError } = await supabase
      .from('chat_messages')
      .select('role, content')
      .eq('conversation_id', currentConversationId)
      .order('created_at', { ascending: true })
      .limit(20); // Last 20 messages for context

    if (historyError) {
      console.error('Error fetching message history:', historyError);
    }

    // Get user's resumes for context
    const { data: userResumes, error: resumesError } = await supabase
      .from('resumes')
      .select('title, personal_info, experience, education, skills, projects')
      .eq('user_id', user.id)
      .limit(5);

    if (resumesError) {
      console.error('Error fetching user resumes:', resumesError);
    }

    // Prepare context for Gemini
    const systemPrompt = `You are a professional resume writing assistant and career advisor. Your role is to help users create, improve, and optimize their resumes. 

Key capabilities:
- Resume content suggestions and improvements
- Industry-specific advice
- Skills recommendations
- Experience description enhancement
- Education section optimization
- ATS (Applicant Tracking System) optimization tips
- Interview preparation advice
- Career development guidance

Guidelines:
- Be professional, encouraging, and constructive
- Provide specific, actionable advice
- Ask clarifying questions when needed
- Focus on quantifiable achievements
- Suggest power words and action verbs
- Keep responses concise but comprehensive
- Reference modern resume best practices

Context about the user:
${userResumes && userResumes.length > 0 ? 
  `The user has ${userResumes.length} resume(s). Recent resume data: ${JSON.stringify(userResumes.slice(0, 2), null, 2)}` : 
  'The user is new and doesn\'t have any resumes yet.'
}

Always maintain a helpful, professional tone and focus specifically on resume and career-related topics.`;

    // Prepare conversation history for Gemini
    const conversationHistory = messageHistory ? messageHistory.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }]
    })) : [];

    // Add current message
    conversationHistory.push({
      role: 'user',
      parts: [{ text: message }]
    });

    // Call Gemini API
    const geminiApiKey = "AIzaSyAU5AuWAK1i6CNO4BbII0huDMm_fnu89Z0";

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          system_instruction: {
            parts: [{ text: systemPrompt }]
          },
          contents: conversationHistory,
          generationConfig: {
            temperature: 0.7,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 1024,
          },
        }),
      }
    );

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();
      console.error('Gemini API error:', errorText);
      throw new Error(`Gemini API error: ${geminiResponse.status}`);
    }

    const geminiData = await geminiResponse.json();
    const assistantMessage = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!assistantMessage) {
      throw new Error('No response from Gemini API');
    }

    // Save assistant message
    const { error: assistantMessageError } = await supabase
      .from('chat_messages')
      .insert([{
        conversation_id: currentConversationId,
        role: 'assistant',
        content: assistantMessage
      }]);

    if (assistantMessageError) {
      console.error('Error saving assistant message:', assistantMessageError);
      throw assistantMessageError;
    }

    console.log('Chat response generated successfully');

    return new Response(JSON.stringify({ 
      message: assistantMessage,
      conversationId: currentConversationId
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in resume-chatbot function:', error);
    return new Response(JSON.stringify({ 
      error: error.message || 'Internal server error'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});