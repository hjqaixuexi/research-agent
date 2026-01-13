import uuid

from sqlalchemy import (  # ty:ignore
    Column,
    DateTime,
    ForeignKey,
    String,
    Text,
)
from sqlalchemy.ext.declarative import declarative_base  # ty:ignore
from sqlalchemy.orm import relationship  # ty:ignore
from sqlalchemy.sql import func  # ty:ignore


def generate_uuid():
    return str(uuid.uuid4())


Base = declarative_base()


class ChatSession(Base):
    __tablename__ = "chat_sessions"

    id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    title = Column(String(200), index=True, nullable=True, default="新会话")

    # 统一命名为 created_at / updated_at
    created_at = Column(DateTime, nullable=False, default=func.now())
    updated_at = Column(
        DateTime, nullable=False, default=func.now(), onupdate=func.now()
    )

    # 修复：ChatMessage 首字母大写
    messages = relationship(
        "ChatMessage", back_populates="session", cascade="all, delete-orphan"
    )


class ChatMessage(Base):
    __tablename__ = "messages"

    id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    session_id = Column(
        String(36),
        ForeignKey("chat_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    role = Column(String(50), nullable=False)  # 'user' 'assistant' 'system','tool'
    content = Column(String, nullable=False)

    # 新增字段，防止 crud 报错
    tool_calls = Column(Text, nullable=True)
    tool_results = Column(Text, nullable=True)

    # 统一命名为 created_at
    created_at = Column(DateTime, nullable=False, default=func.now())

    session = relationship("ChatSession", back_populates="messages")
