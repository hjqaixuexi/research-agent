import os
import sys

from dotenv import load_dotenv
from pydantic_settings import BaseSettings  # ty:ignore

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # backend 目录
ENV_PATH = os.path.join(BASE_DIR, ".env")

print(f"--- 强制加载配置 ---")
print(f"目标 .env 路径: {ENV_PATH}")

if os.path.exists(ENV_PATH):
    print(f"发现 .env 文件，正在手动加载...")
    # 强制加载到环境变量
    load_dotenv(dotenv_path=ENV_PATH, override=True)
else:
    print(f"❌ 严重错误: 在 {ENV_PATH} 找不到 .env 文件！")
    print("请确认文件名为 .env 且不带 .txt 后缀")


class Settings(BaseSettings):
    # 现在这里应该能从环境变量取到了
    deepseek_api_key: str

    deepseek_model: str = "deepseek-chat"
    deepseek_base_url: str = "https://api.deepseek.com"
    database_url: str = "sqlite:///./research-agent.db"
    host: str = "0.0.0.0"
    port: int = 8000
    debug: bool = True
    agent_temperature: float = 0.1
    agent_max_tokens: int = 2000

    class Config:
        env_file = ".env"
        extra = "ignore"


try:
    # 再次检查环境变量
    if not os.getenv("DEEPSEEK_API_KEY"):
        print("警告: 系统环境变量中依然没有 DEEPSEEK_API_KEY")

    settings = Settings()
    print(f"配置加载成功! API Key: {settings.deepseek_api_key[:5]}******")
except Exception as e:
    print(f"\n❌ 最终加载失败: {e}")
    # 备用方案：如果你实在搞不定 .env，可以在这里临时硬编码（仅用于调试，不要提交代码）
    # settings = Settings(deepseek_api_key="sk-你的真实key在这里")
    sys.exit(1)
