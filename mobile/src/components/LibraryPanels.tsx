import {usePlums} from '../components/Plums';
import React, {useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, Image, StyleSheet, View} from 'react-native';
import {Text, TextInput} from './Typography';
import {useNavigation} from '@react-navigation/native';
import {BookOpen, Search, Star} from 'lucide-react-native';

import {NativePressable} from './NativePressable';
import {auth} from '../services/firebase';
import {
  LibraryBook,
  LibraryFavorite,
  listenToLibraryFavorites,
  openLibraryCoverUrl,
  resolvePublicBookFile,
  searchOpenLibrary,
  setLibraryFavorite,
} from '../services/library';
import {colors as baseColors, radii} from '../theme';

function BookCard({book, favorite, onFavorite, onOpen}: {book: LibraryBook; favorite: boolean; onFavorite: () => void; onOpen: () => void}) {
  const skin=usePlums();
  const colors=React.useMemo(()=>({...baseColors,...skin,blue:skin.accent,red:skin.danger}),[skin]);
  const styles=React.useMemo(()=>makeStyles(colors),[colors]);

  const cover = openLibraryCoverUrl(book.coverId);
  return (
    <View style={styles.bookCell}>
      <NativePressable haptic onPress={onOpen} style={styles.coverPress}>
        <View style={styles.cover}>
          {cover ? <Image source={{uri: cover}} resizeMode="cover" style={styles.coverImage} /> : <BookOpen size={28} color={colors.faint} />}
        </View>
      </NativePressable>
      <View style={styles.bookInfo}>
        <Text numberOfLines={2} style={styles.bookTitle}>{book.title}</Text>
        <Text numberOfLines={1} style={styles.bookAuthor}>{book.author}</Text>
        <View style={styles.bookMetaRow}>
          <Text style={styles.bookYear}>{book.firstPublishYear || '—'}</Text>
          <NativePressable haptic onPress={onFavorite} style={styles.starPress}>
            <View style={styles.starInner}>
              <Star size={16} color={favorite ? '#F2B94B' : colors.faint} fill={favorite ? '#F2B94B' : 'transparent'} />
            </View>
          </NativePressable>
        </View>
      </View>
    </View>
  );
}

export function LibraryPanel() {
  const skin=usePlums();
  const colors=React.useMemo(()=>({...baseColors,...skin,blue:skin.accent,red:skin.danger}),[skin]);
  const styles=React.useMemo(()=>makeStyles(colors),[colors]);

  const navigation = useNavigation<any>();
  const uid = auth.currentUser?.uid ?? '';
  const [search, setSearch] = useState('');
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [favorites, setFavorites] = useState<LibraryFavorite[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!uid) return;
    return listenToLibraryFavorites(uid, setFavorites);
  }, [uid]);

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setBooks([]);
      setLoading(false);
      setError('');
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      searchOpenLibrary(q)
        .then(result => { if (active) setBooks(result); })
        .catch(caught => { if (active) setError(caught instanceof Error ? caught.message : 'Erro na busca.'); })
        .finally(() => { if (active) setLoading(false); });
    }, 450);
    return () => {active = false; clearTimeout(timer);};
  }, [search]);

  const favoriteKeys = useMemo(() => new Set(favorites.map(item => item.key)), [favorites]);

  async function openBook(book: LibraryBook) {
    try {
      setError('');
      if (book.ebookAccess !== 'public') {
        setError('Essa edição não possui leitura pública liberada.');
        return;
      }
      setLoading(true);
      const resolved = await resolvePublicBookFile(book);
      if (!resolved) {
        setError('A Open Library não forneceu PDF/EPUB público para essa edição.');
        return;
      }
      navigation.navigate('BookReader', {
        title: book.title,
        bookKey: book.key,
        url: resolved.url,
        format: resolved.type,
        book,
      });
    } catch {setError("Não foi possível abrir o livro.");} finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.panel}>
      <View style={styles.searchBox}>
        <Search size={18} color={colors.faint} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar livros na Open Library"
          placeholderTextColor={colors.faint}
          style={styles.searchInput}
          autoCorrect={false}
        />
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
      {loading && <ActivityIndicator size="small" color={colors.blue} style={styles.loader} />}
      {!loading && search.trim().length < 2 && <Text style={styles.helper}>{favorites.length ? "Seus livros favoritos" : "Digite pelo menos 2 caracteres para buscar."}</Text>}
      {!loading && search.trim().length >= 2 && books.length === 0 && !error && <Text style={styles.helper}>Nenhum livro encontrado.</Text>}
      <View style={styles.grid}>
        {(search.trim().length >= 2 ? books : favorites).map(book => (
          <BookCard
            key={book.key}
            book={book}
            favorite={favoriteKeys.has(book.key)}
            onFavorite={() => void setLibraryFavorite(uid, book, !favoriteKeys.has(book.key))}
            onOpen={() => void openBook(book)}
          />
        ))}
      </View>
    </View>
  );
}

const makeStyles = (colors:typeof baseColors) => StyleSheet.create({
  panel: {paddingTop: 4, paddingBottom: 40},
  searchBox: {height: 48, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 13, borderRadius: radii.lg, backgroundColor: colors.panel2, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border},
  searchInput: {flex: 1, color: colors.text, fontSize: 13},
  loader: {marginTop: 24},
  helper: {marginTop: 20, color: colors.muted, fontSize: 11, textAlign: 'center', lineHeight: 16},
  error: {marginTop: 12, color: colors.red, fontSize: 11, textAlign: 'center'},
  grid: {marginTop: 16, flexDirection: 'row', flexWrap: 'wrap', columnGap: '2.75%', rowGap: 6},
  bookCell: {width: '31.5%', marginBottom: 4},
  coverPress: {width: '100%', aspectRatio: 0.67},
  cover: {flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.panel2},
  coverImage: {...StyleSheet.absoluteFill, width: undefined, height: undefined},
  bookInfo: {paddingTop: 7},
  bookTitle: {color: colors.text, fontSize: 13, lineHeight: 14, fontWeight: '700'},
  bookAuthor: {marginTop: 3, color: colors.muted, fontSize: 12},
  bookMetaRow: {minHeight: 27, marginTop: 2, flexDirection: 'row', alignItems: 'center'},
  bookYear: {flex: 1, color: colors.faint, fontSize: 11},
  starPress: {width: 28, height: 28},
  starInner: {flex: 1, alignItems: 'center', justifyContent: 'center'},
});
