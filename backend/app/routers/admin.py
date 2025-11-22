from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.dependencies import get_db, require_admin_user
from app.schemas.admin import (
    BusinessAdminDetail,
    BusinessAdminSummary,
    BusinessListResponse,
    BusinessStatusRequest,
    BusinessUserListResponse,
    BusinessUserSummary,
    ForcePlanRequest,
    ForcePlanResponse,
    MembershipRoleUpdateRequest,
)
from app.services import admin_service

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin_user)])


@router.get("/businesses", response_model=BusinessListResponse)
def list_businesses(db: Session = Depends(get_db)) -> BusinessListResponse:
    items = []
    for payload in admin_service.list_businesses(db):
        business = payload["business"]
        plan = payload["plan"]
        subscription = payload["subscription"]
        items.append(
            BusinessAdminSummary(
                id=business.id,
                name=business.name,
                category=business.category,
                is_active=business.is_active,
                created_at=business.created_at,
                owner_email=payload.get("owner_email"),
                plan_name=plan.name if plan else None,
                plan_id=plan.id if plan else None,
                stripe_status=subscription.stripe_status if subscription else None,
            )
        )

    return BusinessListResponse(items=items)


@router.get("/businesses/{business_id}", response_model=BusinessAdminDetail)
def get_business_detail(business_id: int, db: Session = Depends(get_db)) -> BusinessAdminDetail:
    payload = admin_service.get_business_detail(db, business_id)
    business = payload["business"]
    plan = payload["plan"]
    subscription = payload["subscription"]
    audit_logs = payload["audit_logs"]
    webhook_logs = payload["webhook_logs"]

    return BusinessAdminDetail(
        id=business.id,
        name=business.name,
        category=business.category,
        is_active=business.is_active,
        created_at=business.created_at,
        owner_email=payload.get("owner_email"),
        plan_name=plan.name if plan else None,
        plan_id=plan.id if plan else None,
        stripe_status=subscription.stripe_status if subscription else None,
        brand_tone=business.brand_tone,
        brand_voice=business.brand_voice,
        brand_description=business.brand_description,
        usage_summary=payload["usage_summary"],
        audit_logs=audit_logs,
        webhook_logs=webhook_logs,
    )


@router.post("/force-plan", response_model=ForcePlanResponse)
def force_plan_assignment_endpoint(
    payload: ForcePlanRequest,
    db: Session = Depends(get_db),
    admin_user=Depends(require_admin_user),
) -> ForcePlanResponse:
    subscription = admin_service.force_plan_assignment(
        db,
        business_id=payload.business_id,
        plan_id=payload.plan_id,
        actor_user_id=admin_user.id,
    )
    return ForcePlanResponse(
        success=True,
        business_id=payload.business_id,
        subscription_id=subscription.id,
        plan_id=subscription.plan_id,
    )


@router.post("/businesses/{business_id}/status", response_model=BusinessAdminSummary)
def update_business_status(
    business_id: int,
    payload: BusinessStatusRequest,
    db: Session = Depends(get_db),
    admin_user=Depends(require_admin_user),
) -> BusinessAdminSummary:
    business = admin_service.set_business_status(
        db,
        business_id=business_id,
        active=payload.active,
        actor_user_id=admin_user.id,
        reason=payload.reason,
    )
    return BusinessAdminSummary(
        id=business.id,
        name=business.name,
        category=business.category,
        is_active=business.is_active,
        created_at=business.created_at,
        owner_email=None,
        plan_name=None,
        plan_id=None,
        stripe_status=None,
    )


@router.get("/businesses/{business_id}/users", response_model=BusinessUserListResponse)
def list_business_users(
    business_id: int,
    db: Session = Depends(get_db),
) -> BusinessUserListResponse:
    items = [
        BusinessUserSummary(**payload)
        for payload in admin_service.list_business_users(db, business_id)
    ]
    return BusinessUserListResponse(items=items)


@router.patch(
    "/businesses/{business_id}/users/{user_id}/role",
    response_model=BusinessUserSummary,
)
def update_business_user_role(
    business_id: int,
    user_id: int,
    payload: MembershipRoleUpdateRequest,
    db: Session = Depends(get_db),
    admin_user=Depends(require_admin_user),
) -> BusinessUserSummary:
    try:
        summary = admin_service.update_membership_role(
            db,
            business_id=business_id,
            user_id=user_id,
            new_role=payload.role,
            actor_user_id=admin_user.id,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return BusinessUserSummary(**summary)

