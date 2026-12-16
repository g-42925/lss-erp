/* eslint-disable @typescript-eslint/no-explicit-any */
import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";
import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import Product from '@/models/Product'
import Companie from '@/models/Companie'
import PredefinedUnit from '@/models/PredefinedUnit'
import "@/models/Tax"

export async function PUT(request: NextRequest) {
  try {
    await connectToDatabase()
    const formData = await request.formData()

    const _id = formData.get("xId") as string;
    const image = formData.get("image") as string;
    const file = formData.get("file") as File;
    const productName = formData.get("productName") as string;
    const barcodeType = formData.get("barcodeType") as string;
    const category = formData.get("category") as string;
    const description = formData.get("description") as string;
    const conversionRatioX = formData.get("conversionRatioX") as string;
    const conversionRatioY = formData.get("conversionRatioY") as string;
    const applicableTax = formData.get("applicableTax") as string;
    const sellingPriceTaxType = formData.get("sellingPriceTaxType") as string;
    const productType = formData.get("productType") as string;
    const sellingPrice = formData.get("sellingPrice") as string;
    const haveExpiredDate = formData.get("haveExpiredDate") as string;
    const discountType = formData.get("discountType") as string;
    const discountValue = formData.get("discountValue") as string;
    const conversionType = formData.get("conversionType") as string;
    const conversionValue = formData.get("conversionValue") as string;
    const packagingId = formData.get("packagingId") as string;
    const reorderPoint = formData.get("reorderPoint") as string;
    const safetyStock = formData.get("safetyStock") as string;
    const variantName = formData.get("variantName") as string | null;
    const isUncertainCostRaw = formData.get("isUncertainCost");
    const hasUncertainCost = isUncertainCostRaw !== null;
    const isUncertainCost = isUncertainCostRaw === "true";
    const nonPerishableRaw = formData.get("nonPerishable");
    const hasNonPerishable = nonPerishableRaw !== null;
    const nonPerishable = nonPerishableRaw === "true";


    if (file instanceof File && file.size > 0) {
      const buffer = await file.arrayBuffer()
      const r = await Companie.findOne({ masterAccountId: formData.get("id") })
      const originalFileName = formData.get('fileName') as string || file.name;
      const fileName = `${crypto.randomUUID()}-${originalFileName}`;
      const cdnUrl = `https://leryn-ljm-4.b-cdn.net/erp_${r.email.split('@')[0]}/product-images/${fileName}`;

      //const fileName = (formData.get("fileName") as string) ?? file.name;

      //const buffer = Buffer.from(await file.arrayBuffer());

      const s3 = new S3Client({
        forcePathStyle: true,
        region: process.env.S3_REGION!,
        endpoint: process.env.S3_ENDPOINT!,
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY!,
          secretAccessKey: process.env.S3_SECRET_KEY!,
        },
      });

      await s3.send(
        new PutObjectCommand({
          Bucket: process.env.S3_BUCKET!,
          Key: `erp_${r.email.split("@")[0]}/product-images/${fileName}`,
          Body: Buffer.from(buffer),
          ContentType: file.type,
        })
      );

      const newProduct = {
        productName,
        ...(barcodeType !== null ? { barcodeType } : {}),
        category,
        description,
        conversionRatioX,
        conversionRatioY,
        applicableTax,
        sellingPriceTaxType,
        productType,
        sellingPrice: sellingPrice ? Number(sellingPrice) : 0,
        image: cdnUrl,
        haveExpiredDate,
        discountType,
        discountValue: discountValue ? Number(discountValue) : 0,
        conversionType,
        conversionValue,
        ...(packagingId !== null ? { packagingId } : {}),
        reorderPoint: reorderPoint ? Number(reorderPoint) : 0,
        safetyStock: safetyStock ? Number(safetyStock) : 0,
        smallestUnitPrice: conversionValue && Number(conversionValue) > 0 ? Number(sellingPrice) / Number(conversionValue) : undefined,
        ...(variantName !== null ? { variantName } : {}),
        ...(hasUncertainCost ? { isUncertainCost } : {}),
        ...(hasNonPerishable ? { nonPerishable } : {})
      }

      console.log("========================== new one =============================")

      const product = await Product.findByIdAndUpdate(
        _id,
        newProduct,
        { new: true }
      )

      console.log("========================== new one =============================")


      return NextResponse.json({
        noResult: false,
        message: "",
        result: product
      });
    }
    else {
      const newProduct = {
        productName,
        ...(barcodeType !== null ? { barcodeType } : {}),
        category,
        description,
        conversionRatioX,
        conversionRatioY,
        applicableTax,
        sellingPriceTaxType,
        productType,
        sellingPrice: sellingPrice ? Number(sellingPrice) : 0,
        ...(image !== null && image !== "" ? { image } : {}),
        haveExpiredDate,
        discountType,
        discountValue: discountValue ? Number(discountValue) : 0,
        conversionType,
        conversionValue,
        ...(packagingId !== null ? { packagingId } : {}),
        reorderPoint: reorderPoint ? Number(reorderPoint) : 0,
        safetyStock: safetyStock ? Number(safetyStock) : 0,
        smallestUnitPrice: conversionValue && Number(conversionValue) > 0 ? Number(sellingPrice) / Number(conversionValue) : undefined,
        ...(variantName !== null ? { variantName } : {}),
        ...(hasUncertainCost ? { isUncertainCost } : {}),
        ...(hasNonPerishable ? { nonPerishable } : {})
      }

      const product = await Product.findByIdAndUpdate(
        _id,
        newProduct,
        { new: true }
      )


      return NextResponse.json({
        noResult: false,
        message: "",
        result: product
      });
    }

  }
  catch (e: any) {
    return NextResponse.json({
      noResult: true,
      message: e.message,
      result: null
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase()
    const formData = await request.formData()

    switch (formData.get('command')) {
      case 'addProduct':
        const file = formData.get("file") as File;
        const productName = formData.get("productName") as string;
        const productId = formData.get("productId") as string;
        const barcodeType = formData.get("barcodeType") as string;
        const category = formData.get("category") as string;
        const description = formData.get("description") as string;
        const conversionRatioX = formData.get("conversionRatioX") as string;
        const conversionRatioY = formData.get("conversionRatioY") as string;
        const applicableTax = formData.get("applicableTax") as string;
        const sellingPriceTaxType = formData.get("sellingPriceTaxType") as string;
        const productType = formData.get("productType") as string;
        const sellingPrice = formData.get("sellingPrice") as string;
        const haveExpiredDate = formData.get("haveExpiredDate") as string;
        const discountType = formData.get("discountType") as string;
        const discountValue = formData.get("discountValue") as string;
        const conversionType = formData.get("conversionType") as string;
        const conversionValue = formData.get("conversionValue") as string;
        const packagingId = formData.get("packagingId") as string;
        const reorderPoint = formData.get("reorderPoint") as string;
        const safetyStock = formData.get("safetyStock") as string;


        if (!file) {
          return NextResponse.json({
            noResult: true,
            message: "product image is required",
            result: null,
            error: true
          });
        }

        // === migration to bunny === //
        const buffer = await file.arrayBuffer()
        const r = await Companie.findOne({ masterAccountId: formData.get("id") })
        const fileName = (formData.get("fileName") as string) ?? file.name;
        const cdnUrl = `https://leryn-ljm-4.b-cdn.net/erp_${r.email.split('@')[0]}/product-images/${fileName}`;

        const s3 = new S3Client({
          forcePathStyle: true,
          region: process.env.S3_REGION!,
          endpoint: process.env.S3_ENDPOINT!,
          credentials: {
            accessKeyId: process.env.S3_ACCESS_KEY!,
            secretAccessKey: process.env.S3_SECRET_KEY!,
          },
        });

        await s3.send(
          new PutObjectCommand({
            Bucket: process.env.S3_BUCKET!,
            Key: `erp_${r.email.split("@")[0]}/product-images/${fileName}`,
            Body: Buffer.from(buffer),
            ContentType: file.type,
          })
        );

        const newProduct = {
          productName,
          productId,
          barcodeType,
          category,
          description,
          conversionRatioX,
          conversionRatioY,
          applicableTax,
          sellingPriceTaxType,
          productType,
          sellingPrice,
          productOf: r._id,
          image: cdnUrl,
          haveExpiredDate,
          discountType,
          discountValue,
          conversionType,
          conversionValue,
          packagingId,
          reorderPoint: reorderPoint ? Number(reorderPoint) : 0,
          safetyStock: safetyStock ? Number(safetyStock) : 0,
          smallestUnitPrice: conversionValue && Number(conversionValue) > 0 ? Number(sellingPrice) / Number(conversionValue) : undefined
        }

        await Product.create(newProduct)

        return NextResponse.json({
          noResult: false,
          message: "product added successfully",
          result: null
        });

      // ─── addVariant: buat item baru, atau varian yang terhubung ke item induk ─
      case 'addVariant': {
        const parentItemId = (formData.get('parentItemId') as string)?.trim() || '';
        const variantName = formData.get('variantName') as string;
        const productName = (formData.get('productName') as string || '').trim();
        const variantSellingPrice = formData.get('sellingPrice') as string;
        const variantApplicableTax = formData.get('applicableTax') as string;
        const variantTaxType = formData.get('sellingPriceTaxType') as string;
        const variantDiscountType = formData.get('discountType') as string;
        const variantDiscountValue = formData.get('discountValue') as string;
        const variantReorderPoint = formData.get('reorderPoint') as string;
        const variantSafetyStock = formData.get('safetyStock') as string;
        const variantIsUncertainCost = formData.get('isUncertainCost') === 'true';
        const variantNonPerishable = formData.get('nonPerishable') === 'true';
        const variantUnitId = (formData.get('unit') as string)?.trim() || '';
        const variantFtbId = (formData.get('ftb') as string)?.trim() || '';
        const category = (formData.get('category') as string || '').trim();
        const subCategory = (formData.get('subCategory') as string || '').trim();
        const brand = (formData.get('brand') as string || '').trim();

        const rCompany = await Companie.findOne({ masterAccountId: formData.get('id') });
        if (!rCompany) {
          return NextResponse.json({ noResult: true, message: 'Company not found', result: null, error: true });
        }

        const parentItem = parentItemId
          ? await Product.findOne({
              _id: parentItemId,
              productOf: rCompany._id,
              isSalesItem: true,
              $or: [{ parentItem: { $exists: false } }, { parentItem: null }],
            })
          : null;
        if (parentItemId && !parentItem) {
          return NextResponse.json({ noResult: true, message: 'Item not found', result: null, error: true });
        }

        let unitDoc: any = null;
        if (variantUnitId) {
          unitDoc = await PredefinedUnit.findOne({ _id: variantUnitId, isActive: true });
          if (!unitDoc) {
            return NextResponse.json({ noResult: true, message: 'Invalid unit', result: null, error: true });
          }
        }

        let ftbDoc: any = null;
        if (variantFtbId) {
          ftbDoc = await PredefinedUnit.findOne({ _id: variantFtbId, isActive: true });
          if (!ftbDoc) {
            return NextResponse.json({ noResult: true, message: 'Invalid factor to base unit', result: null, error: true });
          }
        }

        const variantProductId = `VAR-${String(Date.now()).slice(-7)}`;
        const resolvedUnitSymbol = unitDoc?.symbol || parentItem?.unit || 'pcs';
        const resolvedFtbSymbol = ftbDoc?.symbol || resolvedUnitSymbol;
        const resolvedCategory = category || parentItem?.category || '';
        const resolvedSubCategory = subCategory || parentItem?.subCategory || '';
        const resolvedBrand = brand || parentItem?.brand || '';
        const resolvedVariantName = (variantName || '').trim();
        const generatedName = productName || [resolvedCategory, resolvedSubCategory, resolvedBrand].filter(Boolean).join(' ') || resolvedVariantName || 'Item';

        const variantProduct = await Product.create({
          productName: parentItem ? `${parentItem.productName}${resolvedVariantName ? ` - ${resolvedVariantName}` : ''}` : generatedName,
          productId: variantProductId,
          category: resolvedCategory,
          subCategory: resolvedSubCategory,
          description: parentItem?.description || generatedName,
          image: parentItem?.image || '',
          brand: resolvedBrand,
          conversionRatioX: resolvedUnitSymbol,
          conversionRatioY: resolvedFtbSymbol,
          warehouseUnit: resolvedUnitSymbol,
          saleUnit: resolvedFtbSymbol,
          applicableTax: variantApplicableTax || 'none',
          sellingPriceTaxType: variantTaxType || 'inclusive',
          productType: 'good',
          sellingPrice: Number(variantSellingPrice) || 0,
          productOf: rCompany._id,
          haveExpiredDate: false,
          discountType: variantDiscountType || 'none',
          discountValue: Number(variantDiscountValue) || 0,
          conversionType: 'value',
          conversionValue: ftbDoc ? Number(ftbDoc.factorToBase) || 1 : 1,
          reorderPoint: Number(variantReorderPoint) || 0,
          safetyStock: Number(variantSafetyStock) || 0,
          isUncertainCost: variantIsUncertainCost,
          nonPerishable: variantNonPerishable,
          ...(parentItem ? { parentItem: parentItem._id } : {}),
          isSalesItem: true,
          variantName: parentItem ? resolvedVariantName : '',
          ...(unitDoc ? { unit: unitDoc._id } : {}),
          ...(ftbDoc ? { ftb: ftbDoc._id } : {}),
        });

        const populatedVariant = await Product.findById(variantProduct._id).populate('unit').populate('ftb');

        return NextResponse.json({ noResult: false, message: parentItem ? 'Variant added' : 'Item added', result: populatedVariant, error: false });
      }

      // ─── updateVariant: update item atau varian ─────────────────────────────
      case 'updateVariant': {
        const xId = formData.get('xId') as string;
        const variantName = formData.get('variantName') as string;
        const variantSellingPrice = formData.get('sellingPrice') as string;
        const variantApplicableTax = formData.get('applicableTax') as string;
        const variantTaxType = formData.get('sellingPriceTaxType') as string;
        const variantDiscountType = formData.get('discountType') as string;
        const variantDiscountValue = formData.get('discountValue') as string;
        const variantReorderPoint = formData.get('reorderPoint') as string;
        const variantSafetyStock = formData.get('safetyStock') as string;
        const variantIsUncertainCost = formData.get('isUncertainCost') === 'true';
        const variantNonPerishable = formData.get('nonPerishable') === 'true';
        const hasUnitParam = formData.has('unit');
        const hasFtbParam = formData.has('ftb');
        const variantUnitId = (formData.get('unit') as string)?.trim() || '';
        const variantFtbId = (formData.get('ftb') as string)?.trim() || '';
        const hasCategory = formData.has('category');
        const hasSubCategory = formData.has('subCategory');
        const hasBrand = formData.has('brand');
        const hasProductName = formData.has('productName');
        const category = (formData.get('category') as string || '').trim();
        const subCategory = (formData.get('subCategory') as string || '').trim();
        const brand = (formData.get('brand') as string || '').trim();

        if (!xId) {
          return NextResponse.json({ noResult: true, message: 'xId is required', result: null, error: true });
        }

        const existingVariant = await Product.findById(xId);
        if (!existingVariant) {
          return NextResponse.json({ noResult: true, message: 'Variant not found', result: null, error: true });
        }
        const resolvedVariantName = (variantName || existingVariant.variantName || '').trim();
        const resolvedCategory = hasCategory ? category : (existingVariant.category || '');
        const resolvedSubCategory = hasSubCategory ? subCategory : (existingVariant.subCategory || '');
        const resolvedBrand = hasBrand ? brand : (existingVariant.brand || '');

        let unitDoc: any = null;
        if (hasUnitParam && variantUnitId) {
          unitDoc = await PredefinedUnit.findOne({ _id: variantUnitId, isActive: true });
          if (!unitDoc) {
            return NextResponse.json({ noResult: true, message: 'Invalid unit', result: null, error: true });
          }
        }

        let ftbDoc: any = null;
        if (hasFtbParam && variantFtbId) {
          ftbDoc = await PredefinedUnit.findOne({ _id: variantFtbId, isActive: true });
          if (!ftbDoc) {
            return NextResponse.json({ noResult: true, message: 'Invalid factor to base unit', result: null, error: true });
          }
        }

        const parentItem = existingVariant.parentItem ? await Product.findById(existingVariant.parentItem) : null;
        const generatedName = [resolvedCategory, resolvedSubCategory, resolvedBrand].filter(Boolean).join(' ') || resolvedVariantName || existingVariant.productName || 'Item';
        const submittedName = hasProductName ? (formData.get('productName') as string || '').trim() : '';
        const resolvedProductName = parentItem
          ? `${parentItem.productName}${resolvedVariantName ? ` - ${resolvedVariantName}` : ''}`
          : (submittedName || existingVariant.productName || generatedName);
        const updateFields: Record<string, any> = {
          ...(parentItem && resolvedVariantName ? { variantName: resolvedVariantName } : {}),
          ...(hasCategory ? { category: resolvedCategory } : {}),
          ...(hasSubCategory ? { subCategory: resolvedSubCategory } : {}),
          ...(hasBrand ? { brand: resolvedBrand } : {}),
          isSalesItem: true,
          productName: resolvedProductName,
          applicableTax: variantApplicableTax || 'none',
          sellingPriceTaxType: variantTaxType || 'inclusive',
          sellingPrice: Number(variantSellingPrice) || 0,
          discountType: variantDiscountType || 'none',
          discountValue: variantDiscountType === 'none' ? 0 : (Number(variantDiscountValue) || 0),
          reorderPoint: Number(variantReorderPoint) || 0,
          safetyStock: Number(variantSafetyStock) || 0,
          isUncertainCost: variantIsUncertainCost,
          nonPerishable: variantNonPerishable,
        };

        const unsetFields: Record<string, any> = {};

        if (hasUnitParam) {
          if (unitDoc) {
            updateFields.unit = unitDoc._id;
            updateFields.conversionRatioX = unitDoc.symbol;
            updateFields.warehouseUnit = unitDoc.symbol;
          } else {
            unsetFields.unit = "";
          }
        }

        if (hasFtbParam) {
          if (ftbDoc) {
            updateFields.ftb = ftbDoc._id;
            updateFields.conversionRatioY = ftbDoc.symbol;
            updateFields.saleUnit = ftbDoc.symbol;
            updateFields.conversionValue = Number(ftbDoc.factorToBase) || 1;
          } else {
            unsetFields.ftb = "";
            if (unitDoc) {
              updateFields.conversionRatioY = unitDoc.symbol;
              updateFields.saleUnit = unitDoc.symbol;
            }
            updateFields.conversionValue = 1;
          }
        }

        const updateQuery: Record<string, any> = { $set: updateFields };
        if (Object.keys(unsetFields).length > 0) {
          updateQuery.$unset = unsetFields;
        }

        const updatedVariant = await Product.findByIdAndUpdate(
          xId,
          updateQuery,
          { new: true }
        ).populate('unit').populate('ftb');

        if (!updatedVariant) {
          return NextResponse.json({ noResult: true, message: 'Variant not found', result: null, error: true });
        }

        if (!parentItem && existingVariant.productName !== resolvedProductName) {
          const children = await Product.find({ parentItem: existingVariant._id });
          await Promise.all(children.map((child: any) => Product.updateOne(
            { _id: child._id },
            { $set: { productName: `${resolvedProductName}${child.variantName ? ` - ${child.variantName}` : ''}` } }
          )));
        }

        return NextResponse.json({ noResult: false, message: 'Variant updated', result: updatedVariant, error: false });
      }
    }
  }
  catch (e: any) {
    console.log(e)
    return NextResponse.json({
      noResult: true,
      message: e.message,
      result: null
    });
  }
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const xId = url.searchParams.get('xid')
  const id = url.searchParams.get("id")
  const type = url.searchParams.get("type")
  const salesItems = url.searchParams.get("salesItems")

  try {
    await connectToDatabase()

    if (!xId) {
      const company = await Companie.findOne({
        masterAccountId: id
      })

      // ─── Fetch all sales items (item induk beserta variannya) ───────────────
      if (salesItems) {
        const match: Record<string, any> = {
          productOf: company._id,
          productType: 'good',
          $or: [{ isSalesItem: true }, { parentItem: { $exists: true, $ne: null } }],
        }
        const variants = await Product.aggregate([
          { $match: match },
          {
            $lookup: {
              from: 'batches',
              localField: '_id',
              foreignField: 'productId',
              as: 'batches',
              pipeline: [{ $match: { status: 'ACTIVE' } }]
            }
          },
          { $unwind: { path: '$batches', preserveNullAndEmptyArrays: true } },
          { $group: { _id: '$_id', doc: { $first: '$$ROOT' }, accumulative: { $sum: '$batches.accumulative' }, out: { $sum: '$batches.outQty' } } },
          { $addFields: { remain: { $subtract: ['$accumulative', '$out'] } } },
          { $replaceRoot: { newRoot: { $mergeObjects: ['$doc', { remain: '$remain' }] } } },
          {
            $lookup: {
              from: 'predefinedunits',
              localField: 'unit',
              foreignField: '_id',
              as: 'unit',
            },
          },
          { $unwind: { path: '$unit', preserveNullAndEmptyArrays: true } },
          {
            $lookup: {
              from: 'predefinedunits',
              localField: 'ftb',
              foreignField: '_id',
              as: 'ftb',
            },
          },
          { $unwind: { path: '$ftb', preserveNullAndEmptyArrays: true } },
          { $project: { batches: 0 } },
        ])
        return NextResponse.json({ noResult: false, message: '', result: variants, error: false })
      }
      // ───────────────────────────────────────────────────────────────────────

      const byType = await Product.aggregate([
        {
          $match: {
            productOf: company._id,
            productType: type
          }
        },
        {
          $lookup: {
            from: "batches",
            localField: "_id",
            foreignField: "productId",
            as: "batches",
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$status", "ACTIVE"] }
                    ]
                  }
                }
              }
            ]
          }
        },
        {
          $unwind: {
            path: "$batches",
            preserveNullAndEmptyArrays: true
          }
        },
        {
          $group: {
            _id: "$_id",
            doc: { $first: "$$ROOT" },
            accumulative: { $sum: "$batches.accumulative" },
            out: { $sum: "$batches.outQty" }
          }
        },
        {
          $addFields: {
            remain: {
              $subtract: ["$accumulative", "$out"]
            }
          }
        },
        {
          $replaceRoot: {
            newRoot: {
              $mergeObjects: [
                "$doc",
                {
                  remain: "$remain",
                }
              ]
            }
          }
        },
        {
          $project: {
            batches: 0,
          }
        },
        {
          $lookup: {
            from: "allocations",
            localField: "_id",
            foreignField: "productId",
            as: "allocations"
          }
        },
        {
          $addFields: {
            allocated: {
              $sum: {
                $map: {
                  input: "$allocations",
                  as: "a",
                  in: "$$a.qty"
                }
              }
            }
          }
        },
        {
          $lookup: {
            from: 'predefinedunits',
            localField: 'unit',
            foreignField: '_id',
            as: 'unit',
          },
        },
        {
          $unwind: {
            path: '$unit',
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $lookup: {
            from: 'predefinedunits',
            localField: 'ftb',
            foreignField: '_id',
            as: 'ftb',
          },
        },
        {
          $unwind: {
            path: '$ftb',
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            allocations: 0,
          }
        }
      ])


      const all = await Product.find({
        productOf: company._id,
      }).populate('unit').populate('ftb')

      const products = type === 'all' ? all : byType

      console.log(products)

      return NextResponse.json(
        {
          noResult: false,
          message: "",
          result: products,
          error: false
        }
      )
    }
    else {
      const product = await Product.findById(
        xId
      )

      return NextResponse.json(
        {
          noResult: false,
          message: "",
          result: product,
          error: false
        }
      )
    }
  }
  catch (e: any) {
    return NextResponse.json(
      {
        noResult: true,
        message: e.message,
        result: null,
        error: true
      }
    )
  }
}