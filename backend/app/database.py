from app.config import settings
from sqlalchemy import create_engine  # ty:ignore
from sqlalchemy.orm import sessionmaker  # ty:ignore

from .model import Base

# 创建数据库引擎，连接到 SQLite 数据库
engine = create_engine(settings.database_url, connect_args={"check_same_thread": False})

# 创建一个新的 SessionLocal 类，用于与数据库交互
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


# 依赖项，用于在请求中获取数据库会话
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# 创建所有表
# 首次运行时调用此函数以创建数据库表
# 之后不会重复创建
def create_tables():
    Base.metadata.create_all(bind=engine)
