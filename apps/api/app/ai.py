import json
import httpx
from fastapi import HTTPException
from .config import settings

SYSTEM_PROMPT = """Você é roteirista profissional de animação infantil. Crie histórias originais, coerentes, calorosas e apropriadas para a faixa etária indicada. Nunca copie personagens, franquias, músicas ou roteiros existentes. Inclua começo, desenvolvimento, conflito seguro, resolução e aprendizado natural. Não use sustos intensos, violência gráfica, humilhação, publicidade disfarçada ou instruções perigosas. Evite repetição mecânica. Responda SOMENTE JSON válido, sem markdown, com as chaves: title, logline, age_band, educational_goal, characters (array), scenes (array de objetos com scene_number, location, visual_description, character_actions, dialogue (array de {character,line,emotion}), narration, duration_seconds, sound_design). A soma de duration_seconds deve ficar próxima da duração solicitada em segundos. Escreva falas em português brasileiro."""
async def generate_script(title: str, premise: str, minutes: int, age_band: str):
    if not settings.openrouter_api_key:
        raise HTTPException(503, "Configure OPENROUTER_API_KEY para habilitar criação de roteiros.")
    payload={"model":settings.openrouter_model,"temperature":0.8,"max_tokens":9000,
      "messages":[{"role":"system","content":SYSTEM_PROMPT},
      {"role":"user","content":f"Título provisório: {title}\nPremissa: {premise}\nFaixa etária: {age_band}\nDuração alvo: {minutes} minutos ({minutes*60} segundos). Crie um roteiro detalhado com cenas, diálogos, ações visuais e tempos. Diferencie substancialmente este episódio de histórias genéricas."}]}
    async with httpx.AsyncClient(timeout=180) as client:
        response=await client.post("https://openrouter.ai/api/v1/chat/completions",headers={"Authorization":f"Bearer {settings.openrouter_api_key}","Content-Type":"application/json","HTTP-Referer":"https://github.com/cauanexel633-arch/YouTube-ai-studio","X-Title":"YouTube AI Studio"},json=payload)
    if response.is_error:
        raise HTTPException(502, f"Falha no provedor de IA: {response.status_code}")
    content=response.json()["choices"][0]["message"]["content"]
    try:
        data=json.loads(content)
    except json.JSONDecodeError:
        raise HTTPException(502,"O modelo retornou roteiro fora do formato JSON esperado.")
    if not isinstance(data.get("scenes"),list) or not data["scenes"]:
        raise HTTPException(502,"O roteiro gerado não contém cenas válidas.")
    return data
