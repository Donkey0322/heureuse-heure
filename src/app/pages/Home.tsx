import { type FormEvent, useEffect, useState } from "react";
import styled from "styled-components";
import { catalog } from "../../constants/catalog.ts";
import { Button, Card, Columns, Field, Page, Title } from "../components/ui.tsx";
import { wakeServer } from "../lib/api.ts";
import { navigate } from "../lib/router.ts";
import { text } from "../text.ts";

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
  useEffect(() => void wakeServer(), []);

  const join = (event: FormEvent) => {
    event.preventDefault();
    navigate(`/r/${pin}`);
  };

  return (
    <Page>
      <Title>{text.brand}</Title>
      <p>{text.home.intro}</p>
      <JoinForm onSubmit={join}>
        <Field>
          {text.home.roomCode}
          <input
            required
            inputMode="numeric"
            autoComplete="off"
            pattern="[0-9]{6}"
            maxLength={6}
            title={text.home.roomCodeHint}
            placeholder={text.home.roomCodeHint}
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
          />
        </Field>
        <Button type="submit">{text.home.join}</Button>
      </JoinForm>
      <Columns>
        {catalog.map((game) => (
          <Card key={game.id}>
            <h2>{game.title}</h2>
            {!game.available && <Status>{text.home.comingSoon}</Status>}
            <p>{game.description}</p>
            <div>{text.home.players}: {game.players}</div>
            <div>{text.home.equipment}: {game.equipment}</div>
            {game.available && (
              <p>
                <Button onClick={() => navigate(`/new/${game.id}`)}>
                  {text.home.open}
                </Button>
              </p>
            )}
          </Card>
        ))}
      </Columns>
    </Page>
  );
}
