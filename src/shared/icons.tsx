import {
  siAnthropic, siApachespark, siDatabricks, siDjango, siDocker, siFastapi, siGit, siGithubactions, siGooglecloud,
  siGooglegemini, siHuggingface, siJavascript, siLangchain, siLanggraph, siMeta, siMlflow, siModelcontextprotocol, siMysql, siNumpy, siScikitlearn,
  siN8n, siNextdotjs, siOllama, siOpencv, siPandas, siPostgresql, siPydantic, siPytest, siPython, siPytorch, siReact,
  siSqlalchemy, siSqlite, siStreamlit, siSupabase, siTensorflow, siTypescript,
} from 'simple-icons';

const icons: Record<string, { path: string }> = {
  'anthropic claude': siAnthropic, anthropic: siAnthropic, claude: siAnthropic, 'apache spark': siApachespark, databricks: siDatabricks,
  django: siDjango, docker: siDocker, fastapi: siFastapi, git: siGit, 'github actions': siGithubactions, gcp: siGooglecloud,
  'google cloud': siGooglecloud, 'vertex ai': siGooglecloud, gemini: siGooglegemini, 'hugging face': siHuggingface, javascript: siJavascript,
  langchain: siLangchain, langgraph: siLanggraph, langsmith: siLangchain, 'llama 3': siMeta, mlflow: siMlflow, mcp: siModelcontextprotocol,
  'mcp integration': siModelcontextprotocol, mysql: siMysql, numpy: siNumpy, 'scikit-learn': siScikitlearn, pyspark: siApachespark, n8n: siN8n, 'next.js': siNextdotjs, ollama: siOllama, opencv: siOpencv,
  pandas: siPandas, postgresql: siPostgresql, pydantic: siPydantic, pytest: siPytest, python: siPython, pytorch: siPytorch, react: siReact,
  sqlalchemy: siSqlalchemy, sqlite: siSqlite, streamlit: siStreamlit, supabase: siSupabase, tensorflow: siTensorflow, typescript: siTypescript,
};

/** Brand mark for a known technology, drawn in the current text colour. Unknown names render nothing. */
export function TechIcon({ name, size = 15 }: { name: string; size?: number }) {
  const icon = icons[name.trim().toLowerCase()];
  if (!icon) return null;
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={icon.path} /></svg>;
}
