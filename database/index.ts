import * as SQLite from 'expo-sqlite';

// A solução 'PRAGMA' (está correta)
const dbPromise = SQLite.openDatabaseAsync('mediaPlayer.db').then(async db => {
  await db.execAsync('PRAGMA journal_mode = DELETE;');
  console.log('Modo DELETE ativado.');
  return db;
});

// 1. 'Asset' type (está correto)
type Asset = {
    uri: string;
    filename: string;
    mediaType: string;
    duration: number;
};

// 2. 'MediaItem' type (SIMPLIFICADO, como você pediu)
type MediaItem = {
  id: number;
  uri: string;
  title: string | null;
  duration: number;
  artist: string | null; // <-- Único campo de metadados
  play_count: number;
};

/**
 * 3. 'initDatabase' (com a coluna 'artist')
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
                artist TEXT, -- <-- Coluna para o cache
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
        
        console.log('Banco de dados (com cache de artista) inicializado.');
    } catch (error) {
        console.error('Erro ao inicializar banco de dados:', error);
        throw error;
    }
};

/**
 * 4. 'syncMediaItems' (SIMPLES - não busca metadados aqui)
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

// --- 5. A NOVA FUNÇÃO DE CACHING (SIMPLIFICADA) ---
/**
 * Atualiza uma música no DB com o artista e título.
 */
export const updateMediaMetadata = async (id: number, metadata: {
  title?: string,
  artist?: string,
}) => {
  try {
    const db = await dbPromise;
    await db.runAsync(
      `UPDATE media SET title = ?, artist = ? WHERE id = ?;`,
      [
        // --- A CORREÇÃO ESTÁ AQUI ---
        // Usamos '?? null' para converter 'undefined' em 'null'
        metadata.title ?? null,
        metadata.artist ?? null,
        id
        // -----------------------------
      ]
    );
    console.log(`Metadados (artista) salvos no cache do DB para o ID: ${id}`);
  } catch (e) {
    console.error("Erro ao salvar metadados no DB:", e);
  }
};
// ---------------------------------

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
        const results = await db.getAllAsync<MediaItem>( // <-- Usar o tipo MediaItem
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

export const getVideosPaginated = async (limit = 30, offset = 0) => {
    try {
        const db = await dbPromise;
        const results = await db.getAllAsync<MediaItem>( // <-- Usar o tipo MediaItem
            `SELECT * FROM media WHERE type = 'video' 
             ORDER BY id DESC;`,
            [limit, offset]
        );
        return results;
    } catch (error) {
        console.error('Erro ao buscar vídeos paginados:', error);
        return [];
    }
};

export const getRecentVideos = async (limit = 10) => {
    try {
        const db = await dbPromise;
        const results = await db.getAllAsync<MediaItem>( // <-- Usar o tipo MediaItem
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

export const getMostPlayedMusic = async (limit = 10) => {
    try {
        const db = await dbPromise;
        const results = await db.getAllAsync<MediaItem>( // <-- Usar o tipo MediaItem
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

