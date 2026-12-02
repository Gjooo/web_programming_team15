# MySQL 접속: 접속 정보는 .env(MYSQL_*)에서 읽는다. 테이블은 schema.sql 참고
import os
from contextlib import closing

import pymysql
from pymysql.cursors import DictCursor


def connect():
    return pymysql.connect(
        host=os.environ.get('MYSQL_HOST', 'localhost'),
        port=int(os.environ.get('MYSQL_PORT', '3306')),
        user=os.environ['MYSQL_USER'],
        password=os.environ['MYSQL_PASSWORD'],
        database=os.environ['MYSQL_DATABASE'],
        charset='utf8mb4',
        cursorclass=DictCursor,
        autocommit=True,
    )


def query(sql, args=()):
    """SELECT 결과를 dict 목록으로"""
    with closing(connect()) as conn, conn.cursor() as cur:
        cur.execute(sql, args)
        return cur.fetchall()


def insert(sql, args=()):
    """INSERT 후 새 행의 id"""
    with closing(connect()) as conn, conn.cursor() as cur:
        cur.execute(sql, args)
        return cur.lastrowid


def execute(sql, args=()):
    """UPDATE · DELETE 후 바뀐 행 수"""
    with closing(connect()) as conn, conn.cursor() as cur:
        return cur.execute(sql, args)
