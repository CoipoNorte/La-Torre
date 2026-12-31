import { useGame } from './hooks/useGame';
import { StartScreen } from './components/StartScreen';
import { CharacterSelectScreen } from './components/CharacterSelectScreen';
import { TowerView } from './components/TowerView';
import { CompendiumScreen } from './components/CompendiumScreen';
import { ChroniclesScreen } from './components/ChroniclesScreen';
import { DeathScreen, VictoryScreen } from './components/EndScreens';
import { PostgameScreen } from './components/PostgameScreen';

export default function App() {
  const game = useGame();

  switch (game.screen) {
    case 'start':
      return <StartScreen game={game} />;
    case 'charSelect':
      return <CharacterSelectScreen game={game} />;
    case 'tower':
      return <TowerView game={game} />;
    case 'bestiary':
      return <CompendiumScreen game={game} />;
    case 'scores':
      return <ChroniclesScreen game={game} />;
    case 'death':
      return <DeathScreen game={game} />;
    case 'victory':
      return <VictoryScreen game={game} />;
    case 'postgame':
      return <PostgameScreen game={game} />;
    default:
      return null;
  }
}
