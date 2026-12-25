import { type FormEvent, useState } from "react";
import styled from "styled-components";
import { catalog } from "../../constants/catalog.ts";
import { Button, Card, Columns, Field, Page, Title } from "../components/ui.tsx";
import { navigate } from "../lib/router.ts";

const Status = styled.p`
  margin: 0;
  color: #fca311;
  font-weight: 600;
`;

const JoinForm = styled.form`
  max-width: 24rem;
  margin-top: 1.5rem;
`;

export function Home() {
  const [pin, setPin] = useState("");

  const join = (event: FormEvent) => {
    event.preventDefault();
    navigate(`/r/${pin}`);
  };

  return (
    <Page>
      <Title>痾呵痾呵</Title>
      <p>選一個遊戲、開一個房間，大家用手機掃碼就能一起玩。</p>
      <JoinForm onSubmit={join}>
        <Field>
          輸入房號
          <input
            required
            inputMode="numeric"
            autoComplete="off"
            pattern="[0-9]{6}"
            maxLength={6}
            title="房號是 6 位數字"
            placeholder="6 位數字"
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
          />
        </Field>
        <Button type="submit">加入房間</Button>
      </JoinForm>
      <Columns>
        {catalog.map((game) => (
          <Card key={game.id}>
            <h2>{game.title}</h2>
            {!game.available && <Status>製作中</Status>}
            <p>{game.description}</p>
            <div>人數：{game.players}</div>
            <div>器材：{game.equipment}</div>
            {/* Unfinished games can be opened during development only. */}
            {(game.available ||
              (import.meta.env.DEV && game.id === "fishbowl")) && (
              <p>
                <Button onClick={() => navigate(`/new/${game.id}`)}>
                  開房間
                </Button>
              </p>
            )}
          </Card>
        ))}
      </Columns>
    </Page>
  );
}
