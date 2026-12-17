pub mod config;
pub mod document;
pub mod error;
pub mod point;
pub use config::InkConfig;
pub use document::{Document, DocumentId};
pub use error::InkError;
pub use point::{InkPoint, InkTilt};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn creates_valid_ink_point() {
        let point =
            InkPoint::new(120.5, 250.75, 0.8, 1000, None).expect("Valid point should be created");

        assert_eq!(point.x(), 120.5);
        assert_eq!(point.y(), 250.75);
        assert_eq!(point.pressure(), 0.8);
        assert_eq!(point.timestamp_us(), 1000);
    }

    #[test]
    fn rejects_non_finite_coordinates() {
        assert_eq!(
            InkPoint::new(f64::NAN, 10.0, 0.5, 1000, None),
            Err(InkError::NonFiniteCoordinate)
        );

        assert_eq!(
            InkPoint::new(f64::INFINITY, 10.0, 0.5, 1000, None),
            Err(InkError::NonFiniteCoordinate)
        );

        assert_eq!(
            InkPoint::new(10.0, f64::NEG_INFINITY, 0.5, 1000, None),
            Err(InkError::NonFiniteCoordinate)
        );
    }

    #[test]
    fn rejects_invalid_pressure() {
        for pressure in [-0.1, 1.1, f32::NAN, f32::INFINITY] {
            assert_eq!(
                InkPoint::new(10.0, 20.0, pressure, 1000, None),
                Err(InkError::InvalidPressure)
            );
        }
    }

    #[test]
    fn accepts_pressure_boundaries() {
        assert!(InkPoint::new(0.0, 0.0, 0.0, 0, None).is_ok());
        assert!(InkPoint::new(0.0, 0.0, 1.0, 0, None).is_ok());
    }

    #[test]
    fn validates_tilt_boundaries() {
        assert!(InkTilt::new(45.0, -30.0).is_ok());
        assert!(InkTilt::new(90.0, -90.0).is_ok());
        assert!(InkTilt::new(-90.0, 90.0).is_ok());
    }

    #[test]
    fn rejects_invalid_tilt() {
        assert!(InkTilt::new(91.0, 0.0).is_err());
        assert!(InkTilt::new(-91.0, 0.0).is_err());
        assert!(InkTilt::new(0.0, f32::NAN).is_err());
        assert!(InkTilt::new(0.0, f32::INFINITY).is_err());
    }

    #[test]
    fn accepts_valid_tilt_in_ink_point() {
        let tilt = InkTilt::new(30.0, -20.0).unwrap();

        let point = InkPoint::new(10.0, 20.0, 0.75, 1000, Some(tilt));

        assert!(point.is_ok());
        assert_eq!(point.unwrap().tilt(), Some(tilt));
    }
}
