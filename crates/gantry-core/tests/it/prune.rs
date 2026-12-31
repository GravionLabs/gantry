//! Prunes against a fake engine that answers them later than the request timeout of the client.

use std::time::Duration;

use bollard::{API_DEFAULT_VERSION, Docker};
use gantry_core::{CleanupCategory, cleanup, list_networks, prune_networks};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};

/// The request timeout of the client, in seconds (10 in the app).
const TIMEOUT_SECS: u64 = 1;
/// How late the fake engine answers everything but the ping.
const LATE: Duration = Duration::from_millis(1500);

/// Answers the requests of one connection; only a `ping` engine answers `/_ping`.
async fn serve(stream: TcpStream, ping: bool) {
    let mut stream = BufReader::new(stream);
    loop {
        let mut request = String::new();
        if stream.read_line(&mut request).await.unwrap_or(0) == 0 {
            return;
        }
        let mut header = String::new();
        while stream.read_line(&mut header).await.unwrap_or(0) > 2 {
            header.clear();
        }
        let body = if request.contains("/_ping") {
            if !ping {
                std::future::pending::<()>().await;
            }
            "OK"
        } else {
            tokio::time::sleep(LATE).await;
            if request.contains("/containers/prune") {
                r#"{"ContainersDeleted":["a"],"SpaceReclaimed":1}"#
            } else if request.contains("/images/prune") {
                r#"{"ImagesDeleted":[{"Deleted":"sha256:b"}],"SpaceReclaimed":2}"#
            } else if request.contains("/volumes/prune") {
                r#"{"VolumesDeleted":["c"],"SpaceReclaimed":3}"#
            } else if request.contains("/build/prune") {
                r#"{"CachesDeleted":["d","e"],"SpaceReclaimed":4}"#
            } else if request.contains("/networks/prune") {
                r#"{"NetworksDeleted":["f"]}"#
            } else {
                "[]"
            }
        };
        let response = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\n\r\n{body}",
            body.len()
        );
        if stream.write_all(response.as_bytes()).await.is_err() {
            return;
        }
    }
}

/// Starts a fake engine and returns a client for it.
async fn engine(ping: bool) -> Docker {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = format!("tcp://{}", listener.local_addr().unwrap());
    tokio::spawn(async move {
        while let Ok((stream, _)) = listener.accept().await {
            tokio::spawn(serve(stream, ping));
        }
    });
    Docker::connect_with_http(&address, TIMEOUT_SECS, API_DEFAULT_VERSION).unwrap()
}

#[tokio::test]
async fn a_late_cleanup_reports_what_was_removed() {
    let docker = engine(true).await;
    let result = cleanup(
        &docker,
        &[
            CleanupCategory::Containers,
            CleanupCategory::Images,
            CleanupCategory::Volumes,
            CleanupCategory::BuildCache,
        ],
    )
    .await;
    assert_eq!(result.failures, []);
    let outcomes: Vec<_> = result
        .outcomes
        .iter()
        .map(|o| (o.removed, o.reclaimed))
        .collect();
    assert_eq!(outcomes, [(1, 1.0), (1, 2.0), (1, 3.0), (2, 4.0)]);
}

#[tokio::test]
async fn a_late_network_prune_succeeds_while_a_late_read_times_out() {
    let docker = engine(true).await;
    let outcome = prune_networks(&docker).await.unwrap();
    assert_eq!(outcome.removed, ["f"]);
    let error = list_networks(&docker).await.unwrap_err();
    assert!(error.to_string().contains("Timeout"), "{error}");
}

#[tokio::test]
async fn an_engine_that_does_not_answer_fails_a_prune_after_the_short_timeout() {
    let docker = engine(false).await;
    let prune = tokio::time::timeout(Duration::from_secs(5), prune_networks(&docker));
    let error = prune.await.expect("the short timeout").unwrap_err();
    assert!(error.to_string().contains("Timeout"), "{error}");
}
