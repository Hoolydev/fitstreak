import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp } from '@/lib/context';
import { getAIKeys } from '@/lib/storage';
import { chatAssistant, buildAssistantSystemPrompt, ChatMessage } from '@/lib/ai';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const QUICK_ACTIONS = [
  { label: '💪 Substituir exercício', prompt: 'Preciso de uma substituição para o exercício: ' },
  { label: '🥗 Substituir alimento', prompt: 'Quero substituir este alimento: ' },
  { label: '💡 Dica do dia', prompt: '__SEND__' },
];

export default function AssistantScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useApp();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: 'Olá! Sou seu assistente de fitness e nutrição. Posso ajudar com substituições de exercícios e alimentos, dicas de treino e nutrição. Como posso ajudar?',
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;

    const keys = await getAIKeys();
    if (!keys?.openaiKey) {
      Alert.alert(
        'Chave não configurada',
        'Configure sua OpenAI API Key nas Configurações para usar o assistente.'
      );
      return;
    }

    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: text.trim() };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInputText('');
    setLoading(true);

    try {
      const systemPrompt = profile
        ? buildAssistantSystemPrompt(profile)
        : 'Você é um assistente de fitness e nutrição. Responda sempre em português do Brasil.';

      const history: ChatMessage[] = updatedMessages
        .filter(m => m.id !== 'welcome')
        .map(m => ({ role: m.role, content: m.content }));

      const response = await chatAssistant(history, systemPrompt, keys.openaiKey);
      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response,
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (e: any) {
      Alert.alert('Erro', e.message ?? 'Não foi possível obter resposta do assistente.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAction = async (action: typeof QUICK_ACTIONS[0]) => {
    if (action.prompt === '__SEND__') {
      const tipPrompt = profile
        ? `Me dê uma dica prática de hoje para meu objetivo de ${
            profile.goal === 'cutting'
              ? 'perda de gordura (cutting)'
              : profile.goal === 'bulking'
              ? 'ganho de massa (bulking)'
              : 'manutenção'
          }.`
        : 'Me dê uma dica de fitness e nutrição para hoje.';
      await sendMessage(tipPrompt);
    } else {
      setInputText(action.prompt);
    }
  };

  useEffect(() => {
    if (messages.length > 1) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages.length]);

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === 'user';
    return (
      <View style={[styles.bubbleWrapper, isUser && styles.bubbleWrapperUser]}>
        {!isUser && (
          <View style={styles.avatar}>
            <Ionicons name="sparkles" size={14} color={Colors.dark.accent} />
          </View>
        )}
        <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
          <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>
            {item.content}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 + webTopInset }]}>
        <View style={styles.headerIcon}>
          <Ionicons name="sparkles" size={20} color={Colors.dark.accent} />
        </View>
        <View>
          <Text style={styles.headerTitle}>Assistente IA</Text>
          <Text style={styles.headerSub}>Gemini · GPT-4o</Text>
        </View>
      </View>

      {/* Quick action chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {QUICK_ACTIONS.map(action => (
          <Pressable
            key={action.label}
            onPress={() => handleQuickAction(action)}
            style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.chipText}>{action.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={item => item.id}
        renderItem={renderMessage}
        contentContainerStyle={[
          styles.messagesList,
          { paddingBottom: 16 },
        ]}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
      />

      {/* Loading indicator */}
      {loading && (
        <View style={styles.loadingRow}>
          <View style={styles.avatar}>
            <Ionicons name="sparkles" size={14} color={Colors.dark.accent} />
          </View>
          <View style={styles.loadingBubble}>
            <ActivityIndicator size="small" color={Colors.dark.accent} />
          </View>
        </View>
      )}

      {/* Input */}
      <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Digite sua pergunta..."
          placeholderTextColor={Colors.dark.textTertiary}
          multiline
          maxLength={500}
          returnKeyType="send"
          onSubmitEditing={() => sendMessage(inputText)}
          blurOnSubmit
        />
        <Pressable
          onPress={() => sendMessage(inputText)}
          disabled={!inputText.trim() || loading}
          style={({ pressed }) => [
            styles.sendBtn,
            (!inputText.trim() || loading) && styles.sendBtnDisabled,
            pressed && { opacity: 0.8 },
          ]}
        >
          <Ionicons name="send" size={18} color="#000" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.surfaceBorder,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.dark.accentDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.text,
  },
  headerSub: {
    fontSize: 11,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
    marginTop: 1,
  },
  chipsRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  chip: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  chipText: {
    fontSize: 13,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  messagesList: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
  },
  bubbleWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginBottom: 4,
  },
  bubbleWrapperUser: {
    flexDirection: 'row-reverse',
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.dark.accentDim,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  bubble: {
    maxWidth: '78%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleAssistant: {
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
    borderBottomLeftRadius: 4,
  },
  bubbleUser: {
    backgroundColor: Colors.dark.accentDim,
    borderWidth: 1,
    borderColor: Colors.dark.accent + '40',
    borderBottomRightRadius: 4,
  },
  bubbleText: {
    fontSize: 14,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.text,
    lineHeight: 20,
  },
  bubbleTextUser: {
    color: Colors.dark.text,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  loadingBubble: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.surfaceBorder,
    backgroundColor: Colors.dark.background,
  },
  input: {
    flex: 1,
    backgroundColor: Colors.dark.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.text,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
    maxHeight: 120,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: Colors.dark.accentDim,
    opacity: 0.5,
  },
});
