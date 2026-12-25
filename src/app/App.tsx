import styled from "styled-components";
import { catalog } from "../constants/catalog";

const Page = styled.main`
  box-sizing: border-box;
  min-height: 100vh;
  padding: 3rem 1.25rem;
  background-color: #14213d;
  color: #fdf6e3;
  font-family: system-ui, "PingFang TC", "Noto Sans TC", sans-serif;
  line-height: 1.6;
`;

const Content = styled.div`
  max-width: 44rem;
  margin: 0 auto;
`;

const Title = styled.h1`
  margin: 0;
  font-size: clamp(2rem, 8vw, 3.25rem);
  line-height: 1.2;
`;

const GameList = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
  gap: 1rem;
  margin: 2rem 0 0;
  padding: 0;
  list-style: none;
`;

const GameCard = styled.li`
  padding: 1.25rem;
  border: 1px solid #52618a;
  border-radius: 0.75rem;

  h2 {
    margin: 0;
  }
`;

const Status = styled.p`
  margin: 0.25rem 0 0;
  color: #fca311;
  font-weight: 600;
`;

export default function App() {
  return (
    <Page>
      <Content>
        <Title>痾呵痾呵</Title>
        <p>選一個遊戲、開一個房間，大家用手機掃碼就能一起玩。</p>
        <GameList>
          {catalog.map((game) => (
            <GameCard key={game.id}>
              <h2>{game.title}</h2>
              {!game.available && <Status>製作中</Status>}
              <p>{game.description}</p>
              <div>人數：{game.players}</div>
              <div>器材：{game.equipment}</div>
            </GameCard>
          ))}
        </GameList>
      </Content>
    </Page>
  );
}
