function connectSocket() {
    console.log("SSE Streaming Mode Active");
}

function disconnectSocket() {
    console.log("SSE Streaming Disconnected");
}

async function sendStreamMessage(text, provider, model, attachment) {
    setGeneratingState(true);
    setStatus("AI is thinking...");
    
    streamNode = createStreamingMessage();
    streamNode.dataset.raw = "";
    streamNode.dataset.streaming = "true";

    let currentConversationId = typeof conversationId !== 'undefined' ? conversationId : null;

    try {
        const response = await fetch("/api/chat/stream", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${localStorage.getItem("roxanToken")}`
            },
            body: JSON.stringify({
                text,
                provider,
                model,
                conversationId: currentConversationId,
                attachment
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop(); 

            for (const line of lines) {
                if (line.startsWith("data: ")) {
                    const dataStr = line.replace("data: ", "").trim();
                    if (!dataStr) continue;

                    const data = JSON.parse(dataStr);

                    if (data.type === "conversationCreated") {
                        if (typeof conversationId !== 'undefined') conversationId = data.conversationId;
                        if (typeof loadChats === 'function') loadChats();
                    } else if (data.type === "chunk") {
                        streamNode.dataset.raw += data.text;
                        streamNode.innerHTML = renderMarkdown(streamNode.dataset.raw);
                        if (typeof scrollToBottom === 'function') scrollToBottom();
                    } else if (data.type === "done") {
                        streamNode.dataset.streaming = "false";
                        setGeneratingState(false);
                        setStatus("");
                        if (typeof resetAttachment === 'function') resetAttachment();
                        if (typeof loadChats === 'function') loadChats();
                    } else if (data.type === "error") {
                        throw new Error(data.message);
                    }
                }
            }
        }
    } catch (error) {
        console.error("Stream Error:", error);
        if (streamNode) streamNode.remove();
        if (typeof appendMessage === 'function') appendMessage(`Error: ${error.message}`, "assistant", "Error");
        setGeneratingState(false);
        setStatus("Failed to generate response.");
    }
}

window.connectSocket = connectSocket;
window.disconnectSocket = disconnectSocket;
window.sendStreamMessage = sendStreamMessage;