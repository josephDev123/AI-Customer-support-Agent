import { Command, GraphNode } from '@langchain/langgraph';
import { SupportStateType } from '../state.js';
import { getSupportModel } from '../model.js';
import { HumanMessage, Runtime, SystemMessage } from 'langchain';

export const handleOrderStatus: GraphNode<
  SupportStateType,
  Runtime<any>
> = async (state, config) => {
  const llm = await getSupportModel();

  const response = await llm.invoke([
    new SystemMessage(`
      You are a professional customer support agent.

      Using the information gathered by the previous support handler,
      provide a clear and helpful response to the customer.

      Do not invent information.
    `),
    new HumanMessage(state.customerQuestion),
  ]);

  const finalResponse =
    typeof response.content === 'string'
      ? response.content
      : JSON.stringify(response.content);

  return new Command({
    update: {
      response: '',
    },
  });
};
