-- The moving emoji of The Dock: Mimo and the friends. In a message they are plain text, like :mimo-love:.
-- They can be reactions too. The list is the same as in lib/emoteNames.ts.
alter table public.chat_reactions drop constraint if exists chat_reactions_emoji_check;
alter table public.chat_reactions add constraint chat_reactions_emoji_check check (emoji = any (array['😀', '😂', '😊', '😍', '🥰', '😎', '🤔', '😮', '🤯', '😅', '😉', '😋', '😜', '🤓', '🥳', '😴', '🥱', '😢', '😭', '😡', '😱', '😳', '🤒', '🥶', '🥵', '🤗', '🤫', '🙄', '😇', '🤖', '👻', '👍', '👎', '👏', '🙏', '👋', '🙌', '💪', '🤝', '👌', '🤞', '👀', '🧠', '❤️', '💙', '💚', '💛', '💔', '🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🦁', '🐸', '🐵', '🐔', '🐧', '🦉', '🐢', '🐟', '🦋', '🐝', '🌳', '🌹', '🌞', '🌙', '⭐', '🌈', '🔥', '⛄', '🍎', '🍌', '🍓', '🍉', '🍞', '🧀', '🥚', '🍕', '🍔', '🍦', '🍫', '🎂', '🍵', '☕', '🥛', '🎉', '🎁', '🏆', '🎯', '⚽', '🏀', '🎮', '🎵', '🎬', '📚', '📖', '📝', '💡', '⏰', '📱', '💻', '🏠', '🏫', '🚗', '🚌', '✈️', '🚀', '🌍', '💯', '✅', '❌', '❓', ':mimo-hi:', ':mimo-love:', ':mimo-laugh:', ':mimo-cry:', ':mimo-angry:', ':mimo-sleep:', ':mimo-party:', ':mimo-cool:', ':mimo-think:', ':mimo-wow:', ':mimo-read:', ':mimo-fire:', ':mimo-yes:', ':mimo-no:', ':mimo-coffee:', ':mimo-dance:', ':frog-yum:', ':frog-shy:', ':frog-rain:', ':frog-music:', ':duck-run:', ':duck-snack:', ':snail-fast:', ':snail-peek:']));

-- Sending the same emoji again is not spam, and that goes for the moving ones too: only the words count.
create or replace function public.bot_same(p text)
returns text language sql immutable set search_path = public as $$
  select regexp_replace(regexp_replace(lower(coalesce(p, '')), ':(mimo|frog|duck|snail)-[a-z]{2,10}:', '', 'g'), '[[:space:][:punct:]]+', '', 'g')
$$;
