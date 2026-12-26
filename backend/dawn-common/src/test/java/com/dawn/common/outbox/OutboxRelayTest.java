package com.dawn.common.outbox;

import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.clients.producer.RecordMetadata;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

class OutboxRelayTest {

    @Test
    void relayPipelinesKafkaSendsAndBatchesSaveAllOnce() {
        OutboxRepository repo = mock(OutboxRepository.class);
        OutboxEvent e1 = OutboxEvent.builder().id(1L).topic("t").aggregateType("ORDER").aggregateId(10L).payload("{}").build();
        OutboxEvent e2 = OutboxEvent.builder().id(2L).topic("t").aggregateType("ORDER").aggregateId(11L).payload("{}").build();
        when(repo.findPendingEventsWithLock(100)).thenReturn(List.of(e1, e2));

        AtomicInteger sentCount = new AtomicInteger();
        OutboxRelay relay = new OutboxRelay(repo, "localhost:29092") {
            @Override
            protected Future<RecordMetadata> sendRecord(ProducerRecord<String, String> record) {
                sentCount.incrementAndGet();
                return CompletableFuture.completedFuture(null);
            }
        };

        relay.relay();

        assertThat(sentCount.get()).isEqualTo(2);
        assertThat(e1.getPublishedAt()).isNotNull();
        assertThat(e2.getPublishedAt()).isNotNull();
        assertThat(e1.getAttempts()).isEqualTo(1);
        assertThat(e2.getAttempts()).isEqualTo(1);
        verify(repo, times(1)).saveAll(anyList());
        verify(repo, never()).save(any());
    }
}
