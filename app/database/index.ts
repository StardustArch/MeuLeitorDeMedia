// Em app/database.js
import * as SQLite from 'expo-sqlite';

// A solução 'PRAGMA' para o 'database is locked' (isto está correto)
const dbPromise = SQLite.openDatabaseAsync('mediaPlayer.db').then(async db => {
  await db.execAsync('PRAGMA journal_mode = DELETE;');
  console.log('Modo DELETE ativado.');
  return db;
});

// 1. 'Asset' type SIMPLES (do 'expo-media-library')
type Asset = {
    uri: string;
    filename: string;
    mediaType: string;
    duration: number;
};

// 2. 'MediaItem' type SIMPLES
type MediaItem = {
  id: number;
  uri: string;
  title: string | null;
  duration: number;
  play_count: number;
};

/**
 * 3. 'initDatabase' SIMPLES (sem colunas extra)
 */
export const initDatabase = async () => {
    try {
        const db = await dbPromise;
        
        await db.execAsync(
            `CREATE TABLE IF NOT EXISTS media (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uri TEXT NOT NULL UNIQUE,
                title TEXT,
                type TEXT,
                duration REAL,
                play_count INTEGER DEFAULT 0
            );`
        );
        await db.execAsync(
            `CREATE TABLE IF NOT EXISTS play_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                media_id INTEGER,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (media_id) REFERENCES media (id) ON DELETE CASCADE
            );`
        );
        
        console.log('Banco de dados (Simples) inicializado com sucesso.');
    } catch (error) {
        console.error('Erro ao inicializar banco de dados:', error);
        throw error;
    }
};

/**
 * 4. 'syncMediaItems' SIMPLES
 */
export const syncMediaItems = async (assets: Asset[]) => {
  if (!assets || assets.length === 0) return;
  try {
    const db = await dbPromise;
    const statement = await db.prepareAsync(
      `INSERT OR IGNORE INTO media (uri, title, type, duration)
       VALUES (?, ?, ?, ?);`
    );
    await db.withTransactionAsync(async () => {
      for (const asset of assets) {
        await statement.executeAsync([
          asset.uri,
          asset.filename,
          asset.mediaType,
          asset.duration,
        ]);
      }
    });
    await statement.finalizeAsync();
    console.log(`Sincronização (Simples) concluída (${assets.length}).`);
  } catch (error) {
    console.error('Erro ao sincronizar mídias:', error);
  }
};

// --- O RESTO DAS FUNÇÕES ---
// (Não precisam de mudanças, mas o tipo de 'getMediaById' tem de ser o simples)

export const recordPlay = async (mediaId:any) => {
  try {
    const db = await dbPromise;
    await db.withTransactionAsync(async () => {
      await db.runAsync('INSERT INTO play_history (media_id) VALUES (?);', [mediaId]);
      await db.runAsync('UPDATE media SET play_count = play_count + 1 WHERE id = ?;', [mediaId]);
    });
  } catch (error) {
    console.error('Erro ao registar reprodução:', error);
  }
};

export const getMusicPaginated = async (limit = 20, offset = 0) => {
    try {
        const db = await dbPromise;
        const results = await db.getAllAsync(
            `SELECT * FROM media WHERE type = 'audio' 
             ORDER BY title ASC 
             LIMIT ? OFFSET ?;`,
            [limit, offset]
        );
        return results;
    } catch (error) {
        console.error('Erro ao buscar músicas paginadas:', error);
        return [];
    }
};

/**
 * Obtém vídeos (apenas 'video') do banco de dados de forma paginada.
 * @param {number} limit - Quantos itens por página.
 * @param {number} offset - A partir de qual item começar (a "página").
 */
export const getVideosPaginated = async (limit = 30, offset = 0) => {
    try {
        const db = await dbPromise;
        // A única mudança é 'WHERE type = 'video''
        const results = await db.getAllAsync(
            `SELECT * FROM media WHERE type = 'video' 
             ORDER BY id DESC -- (Mais novos primeiro)
             LIMIT ? OFFSET ?;`,
            [limit, offset]
        );
        return results;
    } catch (error) {
        console.error('Erro ao buscar vídeos paginados:', error);
        return [];
    }
};

/**
 * Obtém os vídeos recentemente abertos.
 * @param {number} limit - Quantos vídeos trazer (ex: 10)
 */
export const getRecentVideos = async (limit = 10) => {
    try {
        const db = await dbPromise;
        
        const results = await db.getAllAsync(
            `SELECT m.*, MAX(ph.timestamp) as last_played
             FROM play_history ph
             JOIN media m ON ph.media_id = m.id
             WHERE m.type = 'video'
             GROUP BY m.id
             ORDER BY last_played DESC
             LIMIT ?;`,
            [limit]
        );
        return results;
    } catch (error) {
        console.error('Erro ao buscar vídeos recentes:', error);
        return [];
    }
};

export const getAllMusicIds = async () => {
    try {
        const db = await dbPromise;
        const results = await db.getAllAsync<{ id: number }>(
            `SELECT id FROM media WHERE type = 'audio' ORDER BY title ASC;`
        );
        return results.map(item => item.id);
    } catch (error) {
        console.error('Erro ao buscar IDs de todas as músicas:', error);
        return [];
    }
};

export const getMostPlayedMusicIds = async (limit = 10) => {
    try {
        const db = await dbPromise;
        const results = await db.getAllAsync<{ id: number }>(
            `SELECT id FROM media
             WHERE type = 'audio' AND play_count > 0
             ORDER BY play_count DESC
             LIMIT ?;`,
            [limit]
        );
        return results.map(item => item.id);
    } catch (error) {
        console.error('Erro ao buscar IDs das mais tocadas:', error);
        return [];
    }
};

export const getMediaById = async (id: number): Promise<MediaItem | null> => {
    try {
        const db = await dbPromise;
        // 5. Garantir que o tipo de retorno é o 'MediaItem' SIMPLES
        const result = await db.getFirstAsync<MediaItem>(
            `SELECT * FROM media WHERE id = ?;`,
            [id]
        );
        return result ?? null; 
    } catch (error) {
        console.error('Erro ao buscar mídia por ID:', error);
        return null;
    }
};

// ... (as suas outras funções, como getMostPlayedMusic, etc.)
export const getMostPlayedMusic = async (limit = 10) => {
    try {
        const db = await dbPromise;
        const results = await db.getAllAsync(
            `SELECT * FROM media
             WHERE type = 'audio' AND play_count > 0
             ORDER BY play_count DESC
             LIMIT ?;`,
            [limit]
        );
        return results;
    } catch (error) {
        console.error('Erro ao buscar músicas mais tocadas:', error);
        return [];
    }
};