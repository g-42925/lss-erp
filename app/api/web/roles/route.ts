import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";

import Role from '@/models/Role'
import Companie from '@/models/Companie'
import Assignment from '@/models/Assignment'
import { requireSuperAdmin } from '@/lib/auth/requireSuperAdmin'

export async function PUT(req: NextRequest) {
	const auth = await requireSuperAdmin(req);
	if ("response" in auth) return auth.response;
	const body = await req.json();
	const { _id, name, pages } = body

	try {
		await connectToDatabase()
		await Role.findByIdAndUpdate(_id, { name })

		// Update assignments: delete old ones and create new ones
		await Assignment.deleteMany({ roleId: _id })

		if (pages && Array.isArray(pages)) {
			const validPages = pages.filter(
				(p: { link?: string; permissions?: string[] }) =>
					p.link && typeof p.link === 'string' && p.link.trim() !== ''
			)
			for (const p of validPages) {
				await Assignment.create({
					roleId: _id,
					link: p.link,
					permissions: Array.isArray(p.permissions) ? p.permissions : ['view']
				})
			}
		}

		return NextResponse.json(
			{
				noResult: false,
				message: "Role updated successfully",
				result: body,
				error: false
			}
		);
	}
	catch (e: unknown) {
		return NextResponse.json(
			{
				noResult: true,
				message: e instanceof Error ? e.message : "Something went wrong",
				result: null,
				error: true
			}
		)
	}

}

export async function DELETE(request: NextRequest) {
	const auth = await requireSuperAdmin(request);
	if ("response" in auth) return auth.response;
	const url = new URL(request.url);
	const id = url.searchParams.get("id")?.trim();
	try {
		await connectToDatabase()
		await Role.findByIdAndDelete(id);
		await Assignment.deleteMany({ roleId: id })
		return NextResponse.json(
			{
				noResult: false,
				message: "",
				result: id,
				error: false
			}
		)
	}
	catch (e: unknown) {
		return NextResponse.json(
			{
				noResult: true,
				message: e instanceof Error ? e.message : "Something went wrong",
				result: null,
				error: true
			}
		)
	}
}

export async function GET(request: NextRequest) {
	const auth = await requireSuperAdmin(request);
	if ("response" in auth) return auth.response;
	const url = new URL(request.url);
	const id = url.searchParams.get("id");

	try {
		await connectToDatabase()
		if (!id) {
			return NextResponse.json(
				{
					noResult: true,
					message: "ID is required",
					result: null,
					error: true
				}
			)
		}

		const company = await Companie.findOne({
			masterAccountId: id
		})

		if (!company) {
			return NextResponse.json(
				{
					noResult: true,
					message: "Company not found",
					result: null,
					error: true
				}
			)
		}

		const roles = await Role.find({
			companyId: company._id
		})

		// Fetch assignments for each role
		const rolesWithPages = await Promise.all(roles.map(async (role) => {
			const assignments = await Assignment.find({ roleId: role._id })
			return {
				...role._doc,
				pages: assignments.map(a => ({
					link: a.link,
					permissions: a.permissions
				}))
			}
		}))

		return NextResponse.json(
			{
				noResult: false,
				message: "",
				result: rolesWithPages,
				error: false
			}
		)
	}
	catch (e: unknown) {
		return NextResponse.json(
			{
				noResult: true,
				message: e instanceof Error ? e.message : "Something went wrong",
				result: null,
				error: true
			}
		)
	}
}

export async function POST(request: NextRequest) {
	const auth = await requireSuperAdmin(request);
	if ("response" in auth) return auth.response;
	try {
		await connectToDatabase()
		const params = await request.json()

		if (!params.id) {
			return NextResponse.json(
				{
					noResult: true,
					message: "ID is required",
					result: null,
					error: true
				}
			)
		}

		const company = await Companie.findOne({
			masterAccountId: params.id
		})

		if (!company) {
			return NextResponse.json(
				{
					noResult: true,
					message: "Company not found",
					result: null,
					error: true
				}
			)
		}

		const isExist = await Role.findOne({
			companyId: company._id,
			name: params.name
		})

		if (isExist) {
			return NextResponse.json(
				{
					noResult: true,
					message: "Role dengan nama tersebut sudah ada.",
					result: null,
					error: true,
				}
			)
		}
		else {
			const newRole = await Role.create({
				companyId: company._id,
				name: params.name
			})

			if (params.pages && Array.isArray(params.pages)) {
				const validPages = params.pages.filter(
					(p: { link?: string; permissions?: string[] }) =>
						p.link && typeof p.link === 'string' && p.link.trim() !== ''
				)
				for (const p of validPages) {
					await Assignment.create({
						roleId: newRole._id,
						link: p.link,
						permissions: Array.isArray(p.permissions) ? p.permissions : ['view']
					})
				}
			}

			return NextResponse.json(
				{
					noResult: false,
					message: "",
					result: newRole,
					error: false
				}
			)
		}
	}
	catch (e: unknown) {
		return NextResponse.json(
			{
				noResult: true,
				message: e instanceof Error ? e.message : "Something went wrong",
				result: null,
				error: true
			}
		)
	}
}
