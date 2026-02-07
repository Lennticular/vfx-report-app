#!/usr/bin/env python3
import sqlite3
import sys

DB = 'vfx_data.db'

def main():
    conn = sqlite3.connect(DB)
    c = conn.cursor()
    try:
        c.execute("ALTER TABLE shots ADD COLUMN shot_type TEXT DEFAULT 'shot';")
        conn.commit()
        print('ALTER_OK')
    except Exception as e:
        print('ALTER_ERR', e)
    try:
        for row in c.execute("PRAGMA table_info(shots);"):
            print(row)
    except Exception as e:
        print('PRAGMA_ERR', e)
    finally:
        conn.close()

if __name__ == '__main__':
    main()
