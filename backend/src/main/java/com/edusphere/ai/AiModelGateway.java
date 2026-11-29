package com.edusphere.ai;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
class AiModelGateway {
 record Answer(String text,Long input,Long output){}
 private final ObjectProvider<ChatModel> models; private final String provider;
 AiModelGateway(ObjectProvider<ChatModel> models,@Value("${spring.ai.model.chat:none}") String provider){this.models=models;this.provider=provider;}
 String provider(){return provider;}
 boolean enabled(){return java.util.Set.of("openai","anthropic","google-genai").contains(provider)&&models.getIfUnique()!=null;}
 Answer generate(String system,String prompt){
  ChatModel model=models.getIfUnique();if(model==null)throw new IllegalStateException("AI unavailable");
  var response=ChatClient.create(model).prompt().system(system).user(prompt).call().chatResponse();
  if(response==null||response.getResult()==null||response.getResult().getOutput()==null)throw new IllegalStateException("Empty response");
  String answer=response.getResult().getOutput().getText();
  if(answer==null||answer.isBlank()||answer.length()>8000)throw new IllegalStateException("Invalid response");
  var usage=response.getMetadata().getUsage();
  return new Answer(answer,usage==null||usage.getPromptTokens()==null?null:usage.getPromptTokens().longValue(),
   usage==null||usage.getCompletionTokens()==null?null:usage.getCompletionTokens().longValue());
 }
}
